/** abre uma página em outra janela (no .exe vira uma janela do app; no navegador, uma janelinha) */
export function abrirEmJanela(id: string) {
  const url = `${location.origin}${location.pathname}?solo=${encodeURIComponent(id)}`
  window.open(url, `kairotec-nota-${id}`, 'popup,width=960,height=820')
}
