"use server";

import { loadConvention } from "@/lib/data/conventions";
import AdminPage from "./components/AdminPage";

export default async function AdminConventionPage({ params }) {
  const resolvedParams = await params;
  const { id } = resolvedParams || {};

  const convention = await loadConvention(id);

  return <AdminPage convention={convention} />;
}