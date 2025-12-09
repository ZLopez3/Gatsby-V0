import { type NextRequest, NextResponse } from "next/server"

// GET /api/transactions - Get user's transactions
// For now, returns mock data. In production, this would query a transactions table
export async function GET(request: NextRequest) {
  try {
    // Mock data structure - in production, this would come from a database
    const transactions = [
      {
        id: "1",
        date: new Date("2024-10-15").toISOString(),
        type: "buy",
        asset: "BTC",
        amount: 0.5,
        price: 43567.89,
        total: 21783.95,
        status: "completed",
      },
      {
        id: "2",
        date: new Date("2024-10-14").toISOString(),
        type: "sell",
        asset: "ETH",
        amount: 2.5,
        price: 2345.67,
        total: 5864.18,
        status: "completed",
      },
      {
        id: "3",
        date: new Date("2024-10-13").toISOString(),
        type: "buy",
        asset: "AAPL",
        amount: 10,
        price: 178.45,
        total: 1784.5,
        status: "completed",
      },
    ]

    return NextResponse.json(transactions)
  } catch (error) {
    console.error("Error fetching transactions:", error)
    return NextResponse.json({ error: "Failed to fetch transactions" }, { status: 500 })
  }
}


