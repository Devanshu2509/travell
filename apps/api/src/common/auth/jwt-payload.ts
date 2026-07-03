/** Claims carried by the stateless JWT access token. */
export interface AccessTokenPayload {
  sub: string;
}

/** The minimal authenticated principal attached to the request by the guard. */
export interface AuthenticatedUser {
  id: string;
}
