/** Error con mensaje pensado para mostrarse tal cual a la persona usuaria. */
export class UserError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
