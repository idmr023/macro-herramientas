import type { ModelKind } from "@/lib/types";

/**
 * Textos de cada parte. Es un módulo de datos puro: lo usan la escena 3D (puntos y despiece)
 * y la página, que lista las mismas partes como texto para lectores de pantalla y buscadores.
 */
export type Part = { id: string; label: string; text: string };

export const PARTS: Record<ModelKind, Part[]> = {
  rotomartillo: [
    { id: "mandril", label: "Mandril SDS-Max", text: "Recibe brocas y cinceles SDS-Max. Entran a presión y se sueltan jalando el collarín, sin llave." },
    { id: "percusion", label: "Caja de percusión", text: "Un pistón comprime aire y golpea la broca con 15 J por impacto: el concreto se rompe por golpe, no por fuerza de brazo." },
    { id: "motor", label: "Motor brushless", text: "1500 W sin escobillas: trabaja más frío y no hay carbones que cambiar." },
    { id: "empunadura", label: "Empuñadura en D", text: "Gatillo largo para apretar con dos o tres dedos, incluso con guantes." },
    { id: "lateral", label: "Mango lateral", text: "Gira alrededor del cuello para trabajar piso, pared o techo con las dos manos." },
  ],
  amoladora: [
    { id: "disco", label: "Disco de 9 pulgadas", text: "230 mm girando a 6,500 RPM. Verifica que tu disco esté marcado para esa velocidad o más." },
    { id: "guarda", label: "Guarda metálica", text: "Desvía chispas y fragmentos. Se orienta según la posición de corte y no se retira nunca." },
    { id: "engranajes", label: "Caja de engranajes", text: "Carcasa en aleación de magnesio: liviana y disipa el calor de los piñones." },
    { id: "motor", label: "Motor de 2400 W", text: "Arranque progresivo, embrague anti-bloqueo y corte por sobrecarga térmica." },
    { id: "lateral", label: "Mango lateral", text: "Se atornilla a izquierda, derecha o arriba. Siempre a dos manos en 9 pulgadas." },
  ],
  "llave-impacto": [
    { id: "cuadrante", label: "Cuadrante de 1/2\"", text: "Encastre para dados de impacto de media pulgada. No uses dados cromados comunes: se quiebran." },
    { id: "impacto", label: "Mecanismo de impacto", text: "Dos masas de acero golpean el yunque en cada vuelta y suman hasta 1,200 Nm." },
    { id: "motor", label: "Motor brushless", text: "Sin escobillas: más trabajo por carga de batería y menos mantenimiento." },
    { id: "gatillo", label: "Gatillo progresivo", text: "Mientras más aprietas, más rápido gira. El selector de encima invierte el sentido." },
    { id: "bateria", label: "Batería de 20 V", text: "Se desliza y traba en la base. Con una de repuesto cargando, no paras." },
  ],
  soldadora: [
    { id: "panel", label: "Panel digital", text: "Muestra el amperaje real y se regula con una sola perilla, hasta 250 A." },
    { id: "igbt", label: "Placa inverter IGBT", text: "Los transistores IGBT convierten la corriente a alta frecuencia: por eso pesa 9.6 kg y no 60." },
    { id: "ventilador", label: "Ventilación forzada", text: "Mantiene fríos los transistores para sostener el ciclo de trabajo de 60%." },
    { id: "bornes", label: "Bornes de salida", text: "Conexión rápida para portaelectrodo y pinza de tierra. Giran un cuarto de vuelta y traban." },
    { id: "carcasa", label: "Carcasa y asa", text: "Chapa de acero con rejillas y asa superior para llevarla al hombro o a la mano." },
  ],
  tronzadora: [
    { id: "disco", label: "Disco abrasivo de 14\"", text: "355 mm a 3,800 RPM. Corta perfil, tubo y ángulo de acero en seco." },
    { id: "guarda", label: "Guarda superior", text: "Cubre medio disco y guía las chispas hacia atrás." },
    { id: "motor", label: "Motor de 2200 W", text: "Montado sobre el brazo: su propio peso ayuda a bajar el disco." },
    { id: "prensa", label: "Prensa con ángulo", text: "Sujeta la pieza y gira para cortes a inglete. Ajusta antes de encender." },
    { id: "base", label: "Base de acero", text: "Apoya en el piso o se emperna al banco." },
  ],
  compresora: [
    { id: "tanque", label: "Tanque de 200 L", text: "Reserva de aire para pistolas de impacto, pintura o limpieza sin que el motor arranque a cada rato." },
    { id: "cabezal", label: "Cabezal de compresión", text: "Dos pistones con aletas de enfriamiento llenan el tanque hasta 175 PSI." },
    { id: "motor", label: "Motor de 5.5 HP", text: "Mueve el cabezal por faja, con menos ruido y desgaste que la transmisión directa." },
    { id: "faja", label: "Guarda de faja", text: "Cubre la faja y el volante, que además sopla aire sobre el cabezal." },
    { id: "regulador", label: "Regulador y manómetros", text: "Uno marca la presión del tanque y el otro la de salida hacia tu herramienta." },
  ],
  "pistola-neumatica": [
    { id: "cuadrante", label: "Cuadrante de 1\"", text: "Para dados de una pulgada: ruedas de volquete, cargador frontal y pernos estructurales." },
    { id: "impacto", label: "Martillo de impacto", text: "Convierte el aire comprimido en golpes de torsión de hasta 3,100 Nm." },
    { id: "cuerpo", label: "Motor neumático", text: "Paletas que giran con aire: no hay chispa eléctrica ni motor que se queme por sobrecarga." },
    { id: "mango", label: "Mango y entrada de aire", text: "Gatillo de una mano y conexión de manguera por la base." },
    { id: "asa", label: "Asa de carga", text: "Para sostener el peso con el otro brazo o colgarla de un balanceador." },
  ],
  torquimetro: [
    { id: "cabezal", label: "Matraca de 3/4\"", text: "Encastre de tres cuartos con palanca para invertir el sentido." },
    { id: "brazo", label: "Brazo de acero", text: "El largo hace el trabajo: a más palanca, menos fuerza para llegar a 700 Nm." },
    { id: "escala", label: "Escala de 140 a 700 Nm", text: "Se lee en el tubo y se afina con el giro del mango." },
    { id: "mango", label: "Mango regulador", text: "Gíralo hasta tu valor y ajusta. Al llegar suena el «trueno»: ahí te detienes." },
    { id: "seguro", label: "Seguro", text: "Traba el valor elegido para que no se mueva mientras trabajas." },
  ],
  "nivel-laser": [
    { id: "horizontal", label: "Plano horizontal", text: "Una línea verde de 360° alrededor de todo el ambiente: cielo raso, zócalos, tableros." },
    { id: "verticales", label: "Dos planos verticales", text: "Se cruzan a 90° en piso y techo para plomos y escuadras." },
    { id: "pendulo", label: "Péndulo autonivelante", text: "Se nivela solo al apoyarlo. Traba el péndulo antes de transportarlo." },
    { id: "bateria", label: "Batería recargable", text: "Se retira por detrás para tener otra lista." },
    { id: "base", label: "Base giratoria", text: "Ajuste fino sobre mesa, trípode o soporte de pared." },
  ],
  tecle: [
    { id: "gancho-superior", label: "Gancho superior", text: "Forjado y con pestillo de seguridad. Cuelga de una viga o carro que soporte la carga." },
    { id: "caja", label: "Caja y freno", text: "Doble trinquete automático: si sueltas la cadena, la carga se queda donde está." },
    { id: "cadena-carga", label: "Cadena de carga", text: "Acero aleado Grado 80. Recorre 3 metros de izaje." },
    { id: "gancho-inferior", label: "Gancho inferior", text: "Gira libre bajo carga para no torcer la cadena. Capacidad: 3,000 kg." },
    { id: "cadena-mando", label: "Cadena de mando", text: "Jala de un lado para subir y del otro para bajar. No necesita electricidad." },
  ],
  gata: [
    { id: "extension", label: "Tornillo de extensión", text: "Se desenrosca a mano para acercarse a la carga antes de bombear." },
    { id: "piston", label: "Pistón cromado", text: "Sube hasta 460 mm. El cromado protege los sellos del polvo y el óxido." },
    { id: "cuerpo", label: "Cuerpo y depósito", text: "Botella soldada eléctricamente que guarda el aceite. Trabaja siempre en vertical." },
    { id: "bomba", label: "Bomba y palanca", text: "Cada palancada empuja aceite bajo el pistón: 20 toneladas con una mano." },
    { id: "base", label: "Base ancha", text: "Reparte el peso en el suelo. Usa torres de seguridad antes de meterte debajo." },
  ],
  generador: [
    { id: "motor", label: "Motor de 420 cc", text: "A gasolina, con arranque eléctrico y jalador de respaldo." },
    { id: "alternador", label: "Alternador de 7.5 kVA", text: "Genera la corriente. El regulador AVR mantiene el voltaje estable para equipos sensibles." },
    { id: "tanque", label: "Tanque de combustible", text: "Hasta 10 horas de autonomía según la carga conectada." },
    { id: "panel", label: "Tablero de salida", text: "Voltímetro, llave de encendido, breakers y tomas." },
    { id: "chasis", label: "Chasis y ruedas", text: "Tubo de acero con ruedas macizas: no se pinchan en obra." },
  ],
  caja: [],
};
