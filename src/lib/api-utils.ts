import { NextResponse } from "next/server";

export type ApiError = {
  error: string;
  details?: string;
};

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function errorResponse(error: string, status = 400, details?: string) {
  const body: ApiError = { error };
  if (details) body.details = details;
  return NextResponse.json(body, { status });
}
