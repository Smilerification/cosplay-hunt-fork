"use server"

import { loadConvention } from "@/lib/data/conventions";
import ConventionDisplayPage from "./components/DisplayPage";

export default async function AdminConventionPage({ params }) {
  const { id } = await params;

  const convention = await loadConvention(id);

  return (
      <ConventionDisplayPage convention={convention}/>
  );
}