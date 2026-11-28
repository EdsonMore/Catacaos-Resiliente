// Paleta de Catacaos Resiliente: azul marino institucional, rojo de alerta y neutros cálidos.
// Pensada para adultos mayores: todo texto alcanza 7:1 de contraste sobre su fondo (WCAG AAA).
// Azul marino = marca y títulos. Naranja = la única acción principal. Verde = validado. Rojo = solo emergencia.
export const colors = {
  azul: '#132E66',
  azulMedio: '#2B4A8C',
  azulSuave: '#EAF0FA',
  naranja: '#EA982B',
  naranjaSuave: '#FDEFD9',
  naranjaClaro: '#FFF7EC',
  verdeExito: '#1D5E40', // 7.7:1 sobre blanco
  verdeExitoSuave: '#E5F3EC',
  rojo: '#8E2A1A', // 8.4:1 sobre blanco, 7.2:1 sobre rojoSuave
  rojoSuave: '#FBEAE6',
  blanco: '#FFFFFF',
  fondo: '#FBF7F1',
  texto: '#2A3550',
  gris: '#404A5C', // 8.4:1 sobre el fondo
  grisBorde: '#EAE3D8',

  // Claves existentes que usan otras pantallas; apuntan a la paleta nueva.
  carbon: '#132E66',
  crema: '#FFF7EC',
  verde: '#132E66',
  ambar: '#EA982B',
  bordeSuave: '#EAE3D8',
  verdeSuave: '#FDEFD9',
  ambarSuave: '#FDEFD9',
};

export const fonts = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semiBold: 'InstrumentSans_600SemiBold',
  semibold: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
  // Serif cálida para títulos de pantalla; el resto del texto sigue en Instrument Sans.
  display: 'Outfit_600SemiBold',
  // Títulos de sección: geométrica y redondeada, más fluida que Instrument Sans.
  section: 'Outfit_600SemiBold',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 10, md: 16, lg: 20, xl: 28, pill: 999 };
// Objetivos táctiles grandes: 56 px para dedos menos precisos (adultos mayores, guantes, manos mojadas).
export const touch = { min: 56 };

// Sombra suave teñida de azul: da profundidad sin verse pesada.
export const shadow = {
  shadowColor: '#132E66',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export function getPalette(emergency: boolean) {
  return {
    primary: emergency ? colors.rojo : colors.azul,
    accent: colors.naranja,
    // Botón de acción: azul marino o rojo con texto blanco (más de 8:1 en ambos casos).
    cta: emergency ? colors.rojo : colors.azul,
    ctaText: colors.blanco,
    background: colors.fondo,
    surface: colors.blanco,
    text: colors.azul,
    body: colors.texto,
    muted: colors.gris,
    border: colors.grisBorde,
    highlight: emergency ? colors.rojoSuave : colors.naranjaSuave,
    info: colors.azulSuave,
    badge: colors.azulSuave,
    success: colors.verdeExito,
    successSoft: colors.verdeExitoSuave,
    emergency: colors.rojo,
  };
}

export type Palette = ReturnType<typeof getPalette>;
