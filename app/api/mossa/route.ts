import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const body = await request.json();
  // Qui fai i calcoli e aggiorni Firebase
  return NextResponse.json({ ok: true });
}
