// Sign in with ChatGPT (OAuth 2.0 + PKCE, public client) so AI analysis can use the owner's
// ChatGPT plan allowance. Docs: https://developers.openai.com/siwc
// Tokens live only in Script Properties. They are never sent to the browser or written to logs.
const OAUTH_AUTHORIZE_URL = "https://auth.openai.com/api/accounts/authorize";
const OAUTH_TOKEN_URL = "https://auth.openai.com/api/accounts/oauth/token";
const OAUTH_DISCOVERY_URL = "https://auth.openai.com/.well-known/openid-configuration";
const OAUTH_RESOURCE = "https://api.openai.com/v1";
// Must be registered exactly, as a loopback URI, on the OAuth client. Nothing listens on it:
// the owner copies the address from the failed redirect into Settings.
const OAUTH_REDIRECT_URI = "http://127.0.0.1:1455/auth/callback";
const OAUTH_PLAN_SCOPE = "chatgpt.tokens.use.direct";
const OAUTH_SCOPE = "openid profile email offline_access resource.invoke " + OAUTH_PLAN_SCOPE;
const OAUTH_PENDING_MS = 15 * 60 * 1000;
const OAUTH_REFRESH_MARGIN_MS = 5 * 60 * 1000;
const OAUTH_DEAD_REFRESH = [
  "invalid_grant",
  "invalid_refresh_token",
  "token_expired",
  "refresh_token_expired",
  "refresh_token_invalidated",
  "refresh_token_reused",
];

const OAUTH_DYNAMIC_CLIENT = "dynamic_agent_client";

/**
 * Step 1: returns the OpenAI sign-in address. The PKCE verifier stays on the server.
 * The first sign-in registers this app with OpenAI (no client secret, no Platform org).
 * OpenAI returns the issued client id in the callback, and every later sign-in reuses it.
 */
function startChatGptLogin() {
  assertOwner_();
  const properties = PropertiesService.getScriptProperties();
  const issued = properties.getProperty("CHATGPT_CLIENT_ID");
  const verifier = randomToken_() + randomToken_();
  const state = randomToken_();
  properties.setProperty("CHATGPT_PENDING", JSON.stringify({ state, verifier, at: Date.now() }));
  return (
    OAUTH_AUTHORIZE_URL +
    "?" +
    formEncode_({
      client_id: issued || OAUTH_DYNAMIC_CLIENT,
      ...(issued ? {} : { agent_name_hint: "Clearity" }),
      ext_agent_host_id: hostId_(properties),
      response_type: "code",
      redirect_uri: OAUTH_REDIRECT_URI,
      scope: OAUTH_SCOPE,
      resource: OAUTH_RESOURCE,
      state,
      nonce: randomToken_(),
      code_challenge_method: "S256",
      code_challenge: challenge_(verifier),
    })
  );
}

/** Step 2: takes the address the browser was sent to after approval and stores the tokens. */
function completeChatGptLogin(callbackUrl) {
  assertOwner_();
  const properties = PropertiesService.getScriptProperties();
  const pending = JSON.parse(properties.getProperty("CHATGPT_PENDING") || "null");
  properties.deleteProperty("CHATGPT_PENDING"); // one attempt per login
  if (!pending || Date.now() - pending.at > OAUTH_PENDING_MS) throw new Error("Sign-in expired. Start again.");
  const query = String(callbackUrl || "").split("#")[0].split("?")[1] || "";
  const param = (name) => {
    const m = query.match(new RegExp("(?:^|&)" + name + "=([^&]*)"));
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  };
  if (param("state") !== pending.state) throw new Error("Sign-in did not match. Start again.");
  if (param("error")) throw new Error("Sign-in was declined or failed.");
  const code = param("code");
  if (!code) throw new Error("No sign-in code found in that address.");

  // Registration returns the issued client id in the callback. Never switch to a different one.
  const issued = properties.getProperty("CHATGPT_CLIENT_ID");
  const returned = param("client_id");
  if (issued && returned && returned !== issued) throw new Error("Sign-in came from a different app. Start again.");
  const clientId = issued || returned;
  if (!clientId || clientId === OAUTH_DYNAMIC_CLIENT) throw new Error("OpenAI did not issue a client id. Start again.");
  const { status, body } = tokenRequest_({
    grant_type: "authorization_code",
    client_id: clientId,
    code,
    code_verifier: pending.verifier,
    redirect_uri: OAUTH_REDIRECT_URI,
    resource: OAUTH_RESOURCE,
  });
  if (status !== 200 || !body.access_token) throw new Error("Sign-in failed" + errorSuffix_(body));
  if (!body.refresh_token) throw new Error("Sign-in gave no refresh token. Start again.");
  if (!planAllowed_(body)) {
    throw new Error("ChatGPT plan usage was not allowed. Approve it on the sign-in screen, or use an API key.");
  }
  properties.setProperty("CHATGPT_CLIENT_ID", clientId); // kept after disconnect, as the docs advise
  saveTokens_(properties, body, clientId);
  return getInsights();
}

function disconnectChatGpt() {
  assertOwner_();
  const properties = PropertiesService.getScriptProperties();
  const tokens = readTokens_(properties);
  // Always forget locally. Revoking is best effort and sends only the refresh token.
  properties.deleteProperty("CHATGPT_AUTH");
  properties.deleteProperty("CHATGPT_MODEL");
  if (tokens) {
    try {
      const doc = JSON.parse(UrlFetchApp.fetch(OAUTH_DISCOVERY_URL, { muteHttpExceptions: true }).getContentText());
      if (doc.revocation_endpoint) {
        UrlFetchApp.fetch(doc.revocation_endpoint, {
          method: "post",
          payload: { token: tokens.refresh, token_type_hint: "refresh_token", client_id: tokens.clientId },
          muteHttpExceptions: true,
        });
      }
    } catch (error) {
      console.warn("Revoke failed");
    }
  }
  return getInsights();
}

/** A valid access token, or null when ChatGPT is not connected. Refreshes are serialized. */
function getAccessToken_() {
  const properties = PropertiesService.getScriptProperties();
  if (!readTokens_(properties)) return null;
  return withLock_(() => {
    const tokens = readTokens_(properties); // re-read: another run may have rotated it
    if (!tokens) return null;
    if (tokens.expires - Date.now() > OAUTH_REFRESH_MARGIN_MS) return tokens.access;
    const { status, body } = tokenRequest_({
      grant_type: "refresh_token",
      client_id: tokens.clientId,
      refresh_token: tokens.refresh,
      resource: OAUTH_RESOURCE,
    });
    if (status === 200 && body.access_token) {
      // Rotation: the replacement refresh token must be stored together with the new access token.
      saveTokens_(properties, { refresh_token: tokens.refresh, scope: tokens.scope, ...body }, tokens.clientId);
      return body.access_token;
    }
    if (OAUTH_DEAD_REFRESH.includes(body.error)) {
      properties.deleteProperty("CHATGPT_AUTH");
      throw haltError_("ChatGPT sign-in expired. Reconnect it in Settings.");
    }
    throw refundError_("Could not refresh ChatGPT sign-in" + errorSuffix_(body)); // keep tokens, retry later
  });
}

function isChatGptConnected_() {
  return Boolean(readTokens_(PropertiesService.getScriptProperties()));
}

function readTokens_(properties) {
  try {
    return JSON.parse(properties.getProperty("CHATGPT_AUTH") || "null");
  } catch (error) {
    return null;
  }
}

function saveTokens_(properties, body, clientId) {
  const scope = body.scope || scopeClaim_(body.access_token);
  properties.setProperty(
    "CHATGPT_AUTH",
    JSON.stringify({
      access: body.access_token,
      refresh: body.refresh_token,
      expires: Date.now() + (Number(body.expires_in) || 3600) * 1000,
      scope,
      clientId,
    }),
  );
}

/** Plan usage needs the chatgpt.tokens.use.direct scope. Unknown scope is left to the API to judge. */
function planAllowed_(body) {
  const scope = body.scope || scopeClaim_(body.access_token);
  return !scope || scope.split(" ").includes(OAUTH_PLAN_SCOPE);
}

/** Reads the scope claim of a JWT access token without verifying it. Used for display and checks only. */
function scopeClaim_(jwt) {
  try {
    const payload = String(jwt).split(".")[1];
    const claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString());
    const scope = claims.scope || claims.scp || "";
    return Array.isArray(scope) ? scope.join(" ") : String(scope);
  } catch (error) {
    return "";
  }
}

function tokenRequest_(form) {
  const response = UrlFetchApp.fetch(OAUTH_TOKEN_URL, { method: "post", payload: form, muteHttpExceptions: true });
  let body = {};
  try {
    body = JSON.parse(response.getContentText()) || {};
  } catch (error) {}
  return { status: response.getResponseCode(), body };
}

// Only the error code is ever reported, never the response body.
function errorSuffix_(body) {
  return body && typeof body.error === "string" ? " (" + body.error.slice(0, 40) + ")." : ".";
}

/** Stops the processing run. The attempt counts. */
function haltError_(message) {
  const error = new Error(message);
  error.halt = true;
  return error;
}

/** Stops the processing run and gives the attempt back: nothing was wrong with the entry. */
function refundError_(message) {
  const error = haltError_(message);
  error.refund = true;
  return error;
}

function hostId_(properties) {
  let id = properties.getProperty("CHATGPT_HOST_ID");
  if (!id) properties.setProperty("CHATGPT_HOST_ID", (id = "urn:uuid:" + Utilities.getUuid()));
  return id;
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, "");
}

function challenge_(verifier) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, verifier, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/, "");
}

function formEncode_(fields) {
  return Object.keys(fields)
    .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(fields[k]))
    .join("&");
}
