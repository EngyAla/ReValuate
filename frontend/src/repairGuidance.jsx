import { useState } from "react";
import "./repairGuidance.css";

const repairSteps = [
  "Photograph the issue and identify the fabric.",
  "Ask a repairer about options, timing and an estimate.",
  "Review the finished repair before wearing or reselling.",
];

export default function RepairGuidance({ onBack }) {
  const [showSampleGuidance, setShowSampleGuidance] = useState(false);

  return (
    <main className="repair-guidance-page">
      <nav className="repair-breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span>/</span>
        <button type="button" onClick={onBack}>Circular Solutions</button>
        <span>/</span>
        <span aria-current="page">Repair</span>
      </nav>

      <section className="repair-hero">
        <div className="repair-hero-copy">
          <h1>Repair it. Wear it. Repeat.</h1>
          <p>
            A good repair can restore a favourite piece without replacing what
            makes it yours.
          </p>
          <a className="repair-primary-action" href="#sample-provider">
            Explore sample provider
          </a>
        </div>
        <img
          src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=1200&q=85"
          alt="A clothing repair in progress"
        />
      </section>

      <section className="repair-starting-points" id="repair-steps">
        <h2>A practical place to start.</h2>
        <div className="repair-steps-grid">
          {repairSteps.map((step, index) => (
            <article className="repair-step-card" key={step}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{step}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="repair-provider-section" id="sample-provider">
        <h2>A local connection, thoughtfully checked.</h2>
        <article className="repair-provider-card">
          <h3>Sample Repair Studio</h3>
          <span>FICTIONAL PROVIDER · PROTOTYPE ONLY</span>
          <p>
            Cairo service area shown as an example. No real address, opening
            hours or contact details are provided. Confirm availability and
            policies with a real provider before arranging a visit.
          </p>
          <button type="button" onClick={() => setShowSampleGuidance(true)}>
            View sample guidance
          </button>
        </article>
      </section>

      {showSampleGuidance && (
        <div
          className="repair-guidance-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowSampleGuidance(false);
            }
          }}
        >
          <section
            className="repair-guidance-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="repair-guidance-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setShowSampleGuidance(false);
              }
            }}
          >
            <h2 id="repair-guidance-title">Before arranging a repair</h2>
            <p>
              Describe the issue, share a clear photo, and ask about materials,
              timing and the estimated cost. This is sample guidance only;
              ReValuate has not verified or partnered with a repair provider.
            </p>
            <button type="button" onClick={() => setShowSampleGuidance(false)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
