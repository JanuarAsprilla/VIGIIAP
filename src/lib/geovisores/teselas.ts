const TAM = 256

export interface TeselaVisible { url: string; izquierdaPx: number; arribaPx: number }

/** Fracción de teselas (x, y) del esquema web mercator para una coordenada y un zoom. */
export function teselaFraccionaria(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom
  const rad = (lat * Math.PI) / 180
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  }
}

/** Rejilla 2×2 de teselas OSM y el desplazamiento en px que deja la coordenada en el centro de un recuadro de ancho × alto. */
export function teselasAlrededor(lat: number, lng: number, zoom: number, ancho: number, alto: number): TeselaVisible[] {
  const z = Math.round(zoom)
  const { x, y } = teselaFraccionaria(lat, lng, z)
  const x0 = Math.floor(x) - 1
  const y0 = Math.floor(y) - 1
  const origenX = ancho / 2 - (x - x0) * TAM
  const origenY = alto / 2 - (y - y0) * TAM
  const max = 2 ** z
  const tesela: TeselaVisible[] = []
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) {
      const tx = ((x0 + dx) % max + max) % max
      const ty = y0 + dy
      if (ty < 0 || ty >= max) continue
      tesela.push({ url: `https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`, izquierdaPx: origenX + dx * TAM, arribaPx: origenY + dy * TAM })
    }
  }
  return tesela
}
