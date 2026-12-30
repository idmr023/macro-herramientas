import type { ModelKind } from "../src/lib/types";

type Row = {
  sku: string; name: string; short: string; category: string; grade: string; kind: ModelKind; description: string; capacity: string; build: string;
  price: number; cost: number; stock: number; reorder: number; kg: number; months: number;
  /** Peso relativo de venta para el historial de demostración. */
  pull: number;
};

/**
 * Los 12 SKUs del video. Precio, peso y especificaciones salen de ahí, con tres excepciones que el
 * video no alcanza a mostrar y van estimadas: MH-NIMP-1, MH-TRQ-34 y MH-NIV-360.
 * El costo, el stock y el punto de reposición son de demostración.
 */
export const CATALOGO: Row[] = [
  { sku: "MH-ROT-1500", name: "Rotomartillo Demoledor SDS-Max 1500W", short: "Rotomartillo", category: "Perforación y demolición", grade: "Uso Pesado", kind: "rotomartillo",
    description: "Diseñado para perforación en concreto armado y demolición continua en obra civil y minería superficial.", capacity: "15 J impacto · Brushless", build: "Mandril SDS-Max · 220V",
    price: 1480, cost: 985, stock: 9, reorder: 8, kg: 11.2, months: 24, pull: 15 },
  { sku: "MH-AMO-2400", name: "Amoladora Angular Industrial 9\" 2400W", short: "Amoladora 9\"", category: "Corte y desbaste", grade: "Uso Industrial", kind: "amoladora",
    description: "Carcasa de engranajes en aleación de magnesio, arranque progresivo y protección contra sobrecarga térmica.", capacity: "6,500 RPM · 2400W", build: "Embrague anti-bloqueo",
    price: 690, cost: 432, stock: 31, reorder: 12, kg: 5.4, months: 24, pull: 19 },
  { sku: "MH-IMP-20V", name: "Llave de Impacto Brushless 1/2\" 20V", short: "Llave de impacto", category: "Ajuste y torque", grade: "Uso Pesado", kind: "llave-impacto",
    description: "Motor sin escobillas y batería de 20 V para montaje y desmontaje de pernos donde no llega el aire ni el cable.", capacity: "1,200 Nm torque máx.", build: "Cuadrante 1/2\" · Batería 20V",
    price: 1150, cost: 760, stock: 4, reorder: 8, kg: 3.8, months: 24, pull: 13 },
  { sku: "MH-INV-250", name: "Soldadora Inverter IGBT 250A Bivoltaje", short: "Soldadora inverter", category: "Soldadura", grade: "Uso Industrial", kind: "soldadora",
    description: "Inversora IGBT portátil para electrodo revestido, con panel digital y doble voltaje de entrada para adaptarse a la red del taller.", capacity: "250A · Ciclo 60%", build: "IGBT · Bivoltaje",
    price: 1620, cost: 1090, stock: 14, reorder: 6, kg: 9.6, months: 24, pull: 9 },
  { sku: "MH-TRO-2200", name: "Tronzadora de Metales 14\" 2200W", short: "Tronzadora 14\"", category: "Corte y desbaste", grade: "Uso Pesado", kind: "tronzadora",
    description: "Corte en seco de perfiles, tubos y ángulos de acero, con prensa graduable para inglete y base empernable.", capacity: "Disco 355 mm · 3,800 RPM", build: "Prensa con ángulo · 220V",
    price: 780, cost: 520, stock: 17, reorder: 6, kg: 16.5, months: 24, pull: 8 },
  { sku: "MH-CMP-200", name: "Compresora Industrial 200L 5.5 HP", short: "Compresora 200 L", category: "Aire y energía", grade: "Uso Pesado", kind: "compresora",
    description: "Cabezal de dos pistones con transmisión por faja para talleres con varias herramientas neumáticas trabajando a la vez.", capacity: "200 L · 175 PSI máx.", build: "Transmisión por faja",
    price: 3450, cost: 2480, stock: 11, reorder: 3, kg: 118, months: 24, pull: 1.3 },
  { sku: "MH-NIMP-1", name: "Pistola de Impacto Neumática 1\" (3,100 Nm)", short: "Pistola neumática 1\"", category: "Ajuste y torque", grade: "Minería", kind: "pistola-neumatica",
    description: "Para ruedas de volquete, cargadores frontales y pernos estructurales. Yunque extendido y asa de carga.", capacity: "3,100 Nm · Yunque extendido", build: "Cuadrante 1\" · Aire comprimido",
    price: 1890, cost: 1290, stock: 7, reorder: 4, kg: 12.8, months: 24, pull: 3.4 },
  { sku: "MH-TRQ-34", name: "Torquímetro de Trueno 3/4\" (140–700 Nm)", short: "Torquímetro 3/4\"", category: "Ajuste y torque", grade: "Uso Industrial", kind: "torquimetro",
    description: "Llave de torque con aviso sonoro para ajuste controlado en ruedas, bridas y estructuras.", capacity: "140–700 Nm · ±3%", build: "Matraca 3/4\" · Acero cromado",
    price: 890, cost: 585, stock: 19, reorder: 5, kg: 6.9, months: 24, pull: 3.6 },
  { sku: "MH-NIV-360", name: "Nivel Láser Autonivelante 3×360º Verde", short: "Nivel láser 3×360º", category: "Medición", grade: "Uso Industrial", kind: "nivel-laser",
    description: "Tres planos láser de 360° para trazar piso, muros y cielo raso en una sola puesta.", capacity: "Alcance 30 m · IP65", build: "Láser verde · Batería recargable",
    price: 720, cost: 455, stock: 26, reorder: 6, kg: 1.6, months: 24, pull: 2.2 },
  { sku: "MH-TEC-3T", name: "Tecle de Cadena Manual 3 Ton × 3 m", short: "Tecle 3 Ton", category: "Izaje y elevación", grade: "Minería", kind: "tecle",
    description: "Doble trinquete de freno automático y ganchos forjados con pestillo de seguridad para izaje vertical.", capacity: "Capacidad 3,000 kg", build: "Cadena aleada Grado 80",
    price: 640, cost: 415, stock: 13, reorder: 5, kg: 23.5, months: 24, pull: 6 },
  { sku: "MH-GAT-20T", name: "Gata Hidráulica Botella 20 Toneladas", short: "Gata 20 Ton", category: "Izaje y elevación", grade: "Uso Pesado", kind: "gata",
    description: "Base soldada eléctricamente contra fugas y pistón cromado para elevación segura de ejes y estructuras.", capacity: "20 Ton · Alt. máx. 460 mm", build: "Válvula de sobrecarga",
    price: 310, cost: 188, stock: 22, reorder: 10, kg: 11.4, months: 18, pull: 11 },
  { sku: "MH-GEN-7500", name: "Generador Eléctrico Industrial 7.5 kVA", short: "Generador 7.5 kVA", category: "Aire y energía", grade: "Minería", kind: "generador",
    description: "Regulador automático de voltaje, chasis tubular con kit de ruedas macizas y autonomía de 10 horas.", capacity: "7.5 kVA · Motor 420 cc", build: "Arranque eléctrico · AVR",
    price: 3890, cost: 2790, stock: 5, reorder: 3, kg: 84, months: 24, pull: 2.6 },
];

type Faq = { q: string; k: string; a: string; quick?: boolean };
export const PREGUNTAS: Faq[] = [
  { q: "¿Cuánto demora y cuánto cuesta el envío?", k: "envio envios despacho flete delivery demora llega entrega provincia plazo costo", quick: true,
    a: "En Lima y Callao entregamos el mismo día o en 24 h con flota propia, y es gratis desde S/ 800. A provincias enviamos por agencia: de 24 h a 12 días según el departamento. El costo exacto sale al elegir tu destino en el pedido." },
  { q: "¿Qué formas de pago aceptan?", k: "pago pagar pagos yape plin tarjeta credito debito efectivo transferencia cuotas qr", quick: true,
    a: "Yape, Plin y tarjeta. Con Yape y Plin generamos el QR con el monto exacto; como las billeteras tienen un tope por operación, los pedidos grandes se dividen en varias partes. También puedes pagar todo de una vez con tarjeta." },
  { q: "¿Cómo veo el estado de mi pedido?", k: "estado pedido orden seguimiento rastrear codigo donde", quick: true,
    a: "Escríbeme aquí tu código (empieza con MH-) y te digo en qué va. Si compraste con tu cuenta, también está en \"Mi cuenta\"." },
  { q: "¿Tienen garantía?", k: "garantia falla fallo malogra malogro defecto repuesto repuestos servicio tecnico",
    a: "Sí. Los equipos tienen 24 meses de garantía (18 la gata hidráulica), con repuestos y servicio técnico en Lima. Guarda tu comprobante y no abras el equipo antes de traerlo." },
  { q: "¿Dan boleta o factura?", k: "boleta factura ruc dni comprobante sunat igv",
    a: "Sí. Ingresa tu DNI para boleta o tu RUC para factura al completar tus datos. Los precios ya incluyen IGV." },
  { q: "¿Dónde están ubicados?", k: "ubicacion direccion tienda local recojo recoger ate cercado lima visitar",
    a: "Despachamos desde Lima (Ate y Cercado). Para visitar el almacén o recoger un equipo, coordina primero por WhatsApp." },
  { q: "¿Cuál es el horario de atención?", k: "horario hora horas atienden abierto domingo sabado feriado",
    a: "Atendemos de lunes a sábado, de 8:00 a 19:00. Puedes comprar en la web a cualquier hora y lo procesamos el siguiente día hábil." },
  { q: "¿Hacen descuentos por volumen?", k: "descuento descuentos rebaja oferta mayor mayoreo volumen cotizacion cotizar empresa corporativo proforma",
    a: "Para compras por volumen o para tu empresa te preparamos una cotización por WhatsApp. Agrega los equipos a tu pedido y mándanos el resumen." },
  { q: "¿Puedo cambiar o devolver un equipo?", k: "devolucion devolver cambio cambiar arrepenti equivoque",
    a: "Si el equipo llegó con falla o no es el que pediste, escríbenos por WhatsApp con tu código de pedido y fotos, y coordinamos el cambio." },
  { q: "¿Funcionan con 220V?", k: "voltaje 220 380 monofasico trifasico enchufe corriente",
    a: "Las herramientas eléctricas trabajan a 220 V. La soldadora inverter es bivoltaje. Si tu taller tiene otra red, consúltanos antes de comprar." },
  { q: "¿Qué me conviene para romper o perforar concreto?", k: "romper perforar concreto pared losa columna demoler picar",
    a: "El rotomartillo demoledor SDS-Max de 1500W: 15 J por impacto, para concreto armado. Si solo vas a colgar cuadros o poner tarugos, es demasiado equipo." },
  { q: "¿Qué necesito para usar la pistola neumática de 1\"?", k: "neumatica compresor manguera caudal aire",
    a: "Una compresora con buen tanque y manguera gruesa. Con la compresora de 200 L y 5.5 HP trabajas con pausas; para uso continuo, consulta el caudal con un asesor." },
];
