export interface AiInsight {
  headline: string;
  category: 'Featured Game' | 'Milestone Alert' | 'Division Watch' | 'Stat Leader' | 'Watchlist Highlight';
  explanation: string;
}

export interface InsightContext {
  today: string;
  standingsSummary: string;
  scheduleText: string;
  leadersText: string;
  watchlistText: string;
}

// Sort order for display — most prominent categories first.
const CATEGORY_PRIORITY: Record<AiInsight['category'], number> = {
  'Watchlist Highlight': 0,
  'Featured Game':       1,
  'Division Watch':      2,
  'Milestone Alert':     3,
  'Stat Leader':         4,
};

const SYSTEM_PROMPT = `You are a knowledgeable MLB baseball analyst providing daily insights.

Given current standings, today's schedule, stat leaders, and a user's watchlist, generate 6-8 baseball insights. Return ONLY a valid JSON array — no markdown, no code fences, no extra text before or after the array.

Each object in the array must have exactly these three fields:
- "headline": a specific, compelling one-sentence headline. Reference real team names and numbers from the data.
- "category": must be exactly one of: "Featured Game", "Milestone Alert", "Division Watch", "Stat Leader", "Watchlist Highlight"
- "explanation": 2-3 sentences explaining why this matters right now. Be specific and analytical.

Rules:
- Only use "Watchlist Highlight" if the user has watchlisted items that appear in the context.
- Do not invent statistics — only reference numbers present in the provided context.
- Prioritize matchups with division implications and players chasing milestones.`;

export class AiInsightsService {
  async generateInsights(context: InsightContext, apiKey: string): Promise<AiInsight[]> {
    const userContent = [
      `Today is ${context.today}.`,
      '',
      'CURRENT STANDINGS (top teams per division):',
      context.standingsSummary,
      '',
      "TODAY'S AND TOMORROW'S GAMES:",
      context.scheduleText,
      '',
      'STAT LEADERS:',
      context.leadersText,
      '',
      "USER'S WATCHLIST:",
      context.watchlistText,
      '',
      'Generate 6-8 insights as a JSON array.',
    ].join('\n');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2048,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userContent }],
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Anthropic API ${response.status}: ${body || response.statusText}`);
    }

    const data    = (await response.json()) as Record<string, unknown>;
    const content = ((data['content'] ?? []) as { type: string; text: string }[]);
    const text    = content.find(c => c.type === 'text')?.text?.trim() ?? '[]';

    // Strip accidental markdown code fences if the model includes them.
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    const insights: AiInsight[] = JSON.parse(cleaned);

    return insights.sort(
      (a, b) => (CATEGORY_PRIORITY[a.category] ?? 99) - (CATEGORY_PRIORITY[b.category] ?? 99),
    );
  }
}
