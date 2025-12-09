User authentication is not implemented (using hardcoded demo user ID)
Performance data calculation is simplified (would need actual trading data for real calculations)
The strategies list page shows risk score instead of % change (would need performance data to calculate)

Step 2 – The simplest cross-agent learning: champion copying

This is the easiest real version of agent learning:
	1.	Cluster users by high-level profile:
	•	similar risk tolerance
	•	similar time horizon
	•	maybe similar deposit size
	2.	Within each cluster, find top-performing strategies based on your risk-adjusted score.
	3.	For users whose strategies underperform, suggest:

“Within your risk profile, strategies with a slightly tighter stop and lower max position size have outperformed yours by 12% over the last 60 days.
Would you like to let Gatsby auto-tune your strategy towards those settings?”

If they click “yes,” you:
	•	make small parameter adjustments toward the “champion” genomes.

That is cross-agent learning.
It’s simple, explainable, and tangible.

4. How to make it feel tangible to users (product layer)

You want it to not just exist technically, but be felt.

Some UX ideas that make the learning obvious:
	•	“Strategy ancestry” view
	•	Show: “Your current strategy is version 7. It has incorporated improvements learned from 142 similar strategies on Gatsby.”
	•	“What we changed and why” cards
	•	“We reduced your stop-loss from 4.5% → 3.2% based on the performance of 321 similar strategies during high-volatility periods.”
	•	“Learning events” timeline
	•	Sprinkle little moments:
	•	“New insight: For conservative users in choppy markets, mixing 4h and 1d has reduced drawdown by X%.”



    Gatsby MVP Roadmap — Phase 2: Build the Moat

Stage 2.1 — Real Champion Copying (Minimum Multi-Agent Learning)

You already implemented a learner job but it’s still generic.
Now we evolve it into true cross-agent learning.

Goal:

Strategies influence each other’s evolution.

Deliverable:

A daily or hourly process that:
	1.	Buckets strategies by:
	•	riskTolerance (LOW / MEDIUM / HIGH)
	•	investmentHorizon (SHORT / MEDIUM / LONG)
	•	Optional: portfolio size (≥ $5k = small, ≥ $25k = medium, ≥ $100k = high)
	2.	Computes a 30-day risk-adjusted performance score for each strategy.
	3.	Identifies champions:
	•	the top 20% in each cluster.
	4.	Generates targeted recommendations for underperformers, e.g.:
Recommendations must be specific to knobs:
	•	stopLossPct
	•	takeProfitPct
	•	positionSizePct
	•	leverage (if enabled)
	•	timeframes (optional for V0)
	5.	Bounded adjustments:
	•	max change = ±0.02 (2%)
	•	move 20–30% toward champion averages

This version is safe, explainable, and operational.

User-facing outcome:

They get a notification like:

Gatsby Recommendation
We found strategies similar to yours that improved performance by 14.3% over the last 30 days using a 3.2% tighter stop-loss and a smaller position size.

Apply Auto-Tune?

The user clicks Apply, and your system updates the genome.

What to build next:
	•	Add a “Strategy Lineage” section in Strategy Detail.
	•	Store every past version of a strategy (versioning).
	•	Show a history timeline:
	•	“Gatsby Adjustment v4 → v5: Stop-loss tightened from 6% → 5.2%”

This transparency = trust.
Trust = retention.

⸻

Stage 2.2 — Improve Genome Quality (The Moat Deepens)

Right now your “strategy genome” is good, but not expressive enough to be powerful.
We want the genome to be:
	•	compact
	•	learnable
	•	mutatable
	•	interpretable

Add the following genome fields (they’re simple additions):
	•	volatilityProfile (“low”, “medium”, “high”)
	•	trendSensitivity (0–1 float)
	•	meanReversionWeight (0–1 float)
	•	momentumWeight (0–1 float)

These will later allow:
	•	Bayesian updates
	•	Genetic evolution
	•	Multi-component strategies

But for now, they’re just more knobs for the learner to optimize.

This is where the moat gets real—your system accumulates structured data no one else has.

⸻

Stage 2.3 — Build the “Insight Engine” (the magic layer)

The Insight Engine = Gatsby’s brain.

Its job:

Convert observations from your strategy population into:
	•	actionable heuristics
	•	aggregated performance trends
	•	cluster insights
	•	regime-specific behaviors

Example Insight Outputs:
	1.	“Medium-risk users with 1–3 month horizons perform best with timeframes 4h + 1d.”
	2.	“Strategies using mean-reversion weighting > 0.6 underperform in high-volatility weeks.”
	3.	“Leverage > 1.5 × correlates to higher drawdowns in short-horizon clusters.”

These insights feed:
	•	The learner job (improves strategies)
	•	UX (“market insights”)
	•	Auto-created recommended strategy templates

This becomes a true competitive advantage.

⸻

Stage 2.4 — Automatic Micro-Experiments (Where it gets powerful)

Once champion copying works reliably, you add:

Micro-experiments (tiny genome mutations):
	1.	Once per week, for each active strategy:
	•	Generate 1–3 “candidate variants”
	•	adjust stopLoss by ±0.02
	•	adjust takeProfit by ±0.02
	•	tweak momentumWeight ±0.1
	2.	Run these candidates with 5–10% capital allocation.
	3.	Compare:

	•	risk-adjusted return
	•	drawdown
	•	volatility fit

	4.	Promote the winner or blend settings.

You’ve now built the early version of:
	•	Evolutionary strategies
	•	Meta-learning
	•	Self-optimization

THIS IS THE DEFENSIBLE MOAT.

No competitor will have your:
	•	strategy lineage dataset
	•	mutation/evolution performance history
	•	per-user genome history
	•	cluster learning dynamics

This is proprietary behavioral data that compounds over time.

⸻

Stage 2.5 — UX to Support the Moat (non-negotiable)

To keep users engaged + build trust:

Build these micro-views:
	•	“How Your Strategy Is Learning” panel
	•	“Cluster Performance Comparison”
	•	“Suggested Improvements” feed
	•	“Lineage Timeline” of changes
	•	“Experiment Results” (optional early feature)

This turns the hidden ML into visible value.
•	(Optionally) refresh prices (for now we can skip or leave a TODO stub).
	•	Recompute performance snapshots for all strategies.
	•	Run the learner job 


	12/6/25 
		Wire Neon Auth
	•	Env vars → init-stack → <StackProvider> → getCurrentUser()
	•	Make strategies belong to currentUser.id
	•	Make all user-facing queries filter by userId
	2.	Set up orchestrator scheduling
	•	Decide hosting (Vercel is easiest).
	•	Add Vercel Cron (or external HTTP cron) to call /api/jobs/orchestrator/run daily.
	•	Keep orchestratorEnabled flag so you can flip it off from the dev panel.
