"use client";

import { useEffect } from "react";

/**
 * Mantém a tela (e o computador) acordada enquanto `ativo`: sem isso, o
 * computador suspende no meio da apresentação, da retrospectiva ou de um
 * vídeo sendo montado. Usa o "Screen Wake Lock" do navegador; o navegador
 * solta o pedido quando a aba some, então ele é refeito ao voltar.
 * Com `outraJanela` (o telão, numa janela à parte), pede nela também: vale a
 * que estiver visível.
 */
export function useTelaAcesa(ativo: boolean, outraJanela?: Window | null) {
  useEffect(() => {
    if (!ativo) return;
    let encerrado = false;
    const travas = new Map<Window, WakeLockSentinel>();
    const janelas = [...new Set([window, outraJanela].filter((j): j is Window => !!j && !j.closed))];

    const pedir = async (j: Window) => {
      if (j.closed) return;
      const wl = (j.navigator as Navigator).wakeLock;
      if (!wl || j.document.visibilityState !== "visible" || travas.get(j)?.released === false) return;
      try {
        const trava = await wl.request("screen");
        if (encerrado) void trava.release();
        else travas.set(j, trava);
      } catch {
        /* bateria fraca, permissão negada ou navegador antigo: segue sem a trava */
      }
    };
    const pedirTodas = () => janelas.forEach((j) => void pedir(j));
    const aoVoltar = () => pedirTodas();

    pedirTodas();
    janelas.forEach((j) => j.document.addEventListener("visibilitychange", aoVoltar));
    // Se o navegador soltar a trava sozinho (ex.: economia de energia), pede de novo.
    const id = window.setInterval(pedirTodas, 30_000);
    return () => {
      encerrado = true;
      window.clearInterval(id);
      janelas.forEach((j) => !j.closed && j.document.removeEventListener("visibilitychange", aoVoltar));
      travas.forEach((t) => void t.release().catch(() => undefined));
      travas.clear();
    };
  }, [ativo, outraJanela]);
}
