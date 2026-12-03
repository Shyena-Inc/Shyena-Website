import { createRoot } from "react-dom/client";

import { mountComposer } from "./composer-client";
import { EditorialIndex, type ArticleRow } from "./editorial-index";

const index = document.getElementById("editorial-index-root");
const data = document.getElementById("editorial-index-data");
if (index && data) {
  const rows = JSON.parse(data.textContent ?? "[]") as ArticleRow[];
  createRoot(index).render(<EditorialIndex rows={rows} />);
}

mountComposer();
