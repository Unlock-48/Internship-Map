import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authorizeInternalApi } from "@/lib/internal-api-auth";
import {
  escapeLikePattern,
  getDomainSearchTerm,
  internalCompanySchema,
  internalCompanySearchSchema,
  normalizeCompanyDomain
} from "@/lib/internal-company";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server credentials are not configured");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function authorize(request: NextRequest) {
  const result = authorizeInternalApi(request.headers.get("x-api-key"), process.env.MCP_API_KEY);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return null;
}

export async function GET(request: NextRequest) {
  const denied = authorize(request);
  if (denied) return denied;

  const parsedQuery = internalCompanySearchSchema.safeParse(request.nextUrl.searchParams.get("q"));
  if (!parsedQuery.success) {
    return NextResponse.json({ error: "q must contain 1 to 100 characters" }, { status: 400 });
  }

  try {
    const supabase = client();
    const nameTerm = escapeLikePattern(parsedQuery.data);
    const domainTerm = escapeLikePattern(getDomainSearchTerm(parsedQuery.data));
    const [nameResult, domainResult] = await Promise.all([
      supabase.from("companies").select("id,name,website,normalized_domain,status,province,created_at")
        .ilike("name", `%${nameTerm}%`).limit(10),
      supabase.from("companies").select("id,name,website,normalized_domain,status,province,created_at")
        .ilike("normalized_domain", `%${domainTerm}%`).limit(10)
    ]);
    if (nameResult.error) throw nameResult.error;
    if (domainResult.error) throw domainResult.error;

    const matches = new Map<string, NonNullable<typeof nameResult.data>[number]>();
    for (const company of [...(nameResult.data ?? []), ...(domainResult.data ?? [])]) {
      matches.set(company.id, company);
    }
    return NextResponse.json({ data: Array.from(matches.values()).slice(0, 10) });
  } catch (error) {
    console.error("Internal company search failed", error);
    return NextResponse.json({ error: "Unable to search companies" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const denied = authorize(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  const parsedBody = internalCompanySchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "Invalid company data", details: parsedBody.error.flatten() }, { status: 400 });
  }

  const input = parsedBody.data;
  const normalizedDomain = normalizeCompanyDomain(input.website);
  try {
    const supabase = client();
    const { data: existing, error: lookupError } = await supabase.from("companies")
      .select("id,name,website,normalized_domain,status,province,created_at")
      .eq("normalized_domain", normalizedDomain).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return NextResponse.json({ error: "Company domain already exists", data: existing }, { status: 409 });

    const slugBase = input.name.toLowerCase().replace(/[^a-z0-9ก-๙]+/g, "-").replace(/^-|-$/g, "") || "company";
    const { data: created, error: insertError } = await supabase.from("companies").insert({
      name: input.name,
      slug: `${slugBase}-${randomUUID()}`,
      website: input.website,
      normalized_domain: normalizedDomain,
      mcp_roles: input.roles,
      description: input.notes || null,
      address: input.location || "ไม่ระบุ",
      district: "ไม่ระบุ",
      province: input.location || "ไม่ระบุ",
      status: "pending",
      created_by: "mcp-bot",
      last_verified_at: null
    }).select("id,name,website,normalized_domain,status,province,created_at").single();

    if (insertError?.code === "23505") {
      const { data: duplicate, error: duplicateLookupError } = await supabase.from("companies")
        .select("id,name,website,normalized_domain,status,province,created_at")
        .eq("normalized_domain", normalizedDomain).maybeSingle();
      if (duplicateLookupError) throw duplicateLookupError;
      return NextResponse.json({ error: "Company domain already exists", data: duplicate }, { status: 409 });
    }
    if (insertError) throw insertError;
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("Internal company creation failed", error);
    return NextResponse.json({ error: "Unable to save company" }, { status: 500 });
  }
}
