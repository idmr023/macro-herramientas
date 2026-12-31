const No = class {
  constructor() {
    throw new Error("No disponible en la demo");
  }
} as any;
export default No;
export { No as MercadoPagoConfig, No as Payment, No as Preference, No as Anthropic };
