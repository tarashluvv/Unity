export function unauthorized(message = 'Unauthorized') {
  return Response.json({ success: false, error: message }, { status: 401 });
}

export function forbidden(message = 'Forbidden - insufficient permissions') {
  return Response.json({ success: false, error: message }, { status: 403 });
}

export function badRequest(message = 'Bad request') {
  return Response.json({ success: false, error: message }, { status: 400 });
}

export function notFound(message = 'Not found') {
  return Response.json({ success: false, error: message }, { status: 404 });
}

export function internalError(message = 'Internal server error') {
  return Response.json({ success: false, error: message }, { status: 500 });
}
