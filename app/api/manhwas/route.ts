import { NextResponse } from "next/server";
import {
  CATALOG_PAGE_SIZE,
  fetchCatalogFromRequest,
} from "@/lib/biblioteca/catalogService";

export const dynamic = "force-dynamic";

const MAX_MANGADEX_OFFSET = 10000;

function resolveLimit(searchParams: URLSearchParams): number {
  const rawLimit = Number.parseInt(searchParams.get("limit") || "", 10);
  if (!Number.isFinite(rawLimit) || rawLimit <= 0) {
    return CATALOG_PAGE_SIZE;
  }
  return Math.min(Math.max(rawLimit, 1), 100);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

    const limit = CATALOG_PAGE_SIZE;
    const requestedLimit = resolveLimit(searchParams);
    const maxConsultablePages = Math.max(
      1,
      Math.floor(MAX_MANGADEX_OFFSET / limit),
    );

    if (page > maxConsultablePages) {
      return NextResponse.json(
        {
          results: [],
          total: 0,
          totalPages: maxConsultablePages,
          maxConsultablePages,
          limit: requestedLimit,
          outOfRange: true,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const payload = await fetchCatalogFromRequest(request, "manhwa");
    return NextResponse.json(
      {
        ...payload,
        maxConsultablePages,
        outOfRange: false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/manhwas] Error al consultar catálogo:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Error interno al consultar el catálogo de manhwas.";
    return NextResponse.json(
      {
        results: [],
        total: 0,
        totalPages: 0,
        outOfRange: false,
        error: message,
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}