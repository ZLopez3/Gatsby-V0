import { type NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { calculateStrategyCurrentValueFromPrices } from "@/lib/strategyCurrentValue";

/**
 * GET /api/strategies/[strategyId]/current-value
 * Returns the current value of a strategy using the same calculation as the strategy detail page
 * Uses price-based cumulative returns, matching the frontend calculation
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ strategyId: string }> }
) {
  try {
    const user = await requireCurrentUser();
    const { strategyId } = await params;

    // Verify strategy belongs to user (done in the shared function)
    const result = await calculateStrategyCurrentValueFromPrices(strategyId);

    if (!result) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Strategy Current Value] Error:", error);

    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to calculate strategy current value" },
      { status: 500 }
    );
  }
}

