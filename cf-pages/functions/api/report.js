// GET /api/report?token=<coingecko-id>&days=<7|30|90>
import { buildReport, jsonResponse, errorResponse } from './_report.js';

export async function onRequestGet(context) {
  try {
    const u = new URL(context.request.url);
    const id = (u.searchParams.get('token') || 'solana').trim().toLowerCase();
    const daysRaw = Number(u.searchParams.get('days') || 30);
    const days = [7, 30, 90].includes(daysRaw) ? daysRaw : 30;
    if (!/^[a-z0-9-]+$/.test(id)) return jsonResponse(400, { error: 'Invalid token id' });
    const report = await buildReport(id, days, context.env || {});
    return jsonResponse(200, report);
  } catch (e) {
    return errorResponse(e);
  }
}
