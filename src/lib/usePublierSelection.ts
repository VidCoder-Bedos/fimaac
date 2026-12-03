/**
 * P147 — le câblage React de la sélection publiée, une fois pour cinq écrans.
 *
 * Le journal (P97) publiait sa sélection à la main ; la balance, les tiers, le
 * plan comptable et le grand livre ne publiaient rien. Recopier l'effet cinq
 * fois aurait multiplié les occasions d'oublier l'effacement au démontage — et
 * une sélection fantôme se valide depuis une autre page.
 *
 * Ici, deux effets et une règle : on publie ce qui est **affiché et
 * actionnable**, et **on n'efface que la sienne** en sortant.
 */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { effacerSelection, publierSelection } from "./selectionPartagee";
import type { NatureSelection } from "./selectionNature";

export function usePublierSelection(ids: readonly string[], nature: NatureSelection): void {
  const { pathname } = useLocation();
  const cle = ids.join("|");
  useEffect(() => {
    publierSelection(pathname, cle ? cle.split("|") : [], nature);
  }, [pathname, cle, nature]);
  useEffect(() => () => effacerSelection(pathname), [pathname]);
}
