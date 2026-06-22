function jsonResponse(response, statusCode, payload) {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.end(JSON.stringify(payload));
}

function methodNotAllowed(response, allowedMethods) {
  response.setHeader("allow", allowedMethods.join(", "));
  jsonResponse(response, 405, {
    error: "method_not_allowed",
    allowedMethods,
  });
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === "object") {
    return request.body;
  }

  if (typeof request.body === "string") {
    return JSON.parse(request.body);
  }

  const chunks = [];
  for await (const chunk of request) {
    chunks.push(Buffer.from(chunk));
  }

  const rawBody = Buffer.concat(chunks).toString("utf8");
  if (!rawBody.trim()) {
    return null;
  }
  return JSON.parse(rawBody);
}

module.exports = {
  jsonResponse,
  methodNotAllowed,
  readJsonBody,
};
