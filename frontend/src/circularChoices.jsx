import { useState } from "react";
import "./circularChoices.css";

const circularChoices = [
  {
    name: "Resell",
    tagline: "Find its next wardrobe.",
    description: "Free up space and recover value from pieces you no longer reach for.",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1000&q=85",
    guidance:
      "Create a clear listing with honest condition details, useful photos and a price you choose.",
  },
  {
    name: "Repair",
    tagline: "A small fix. A longer life.",
    description: "Mend a seam, replace a button, or refresh a much-loved favourite.",
    image: "https://i.pinimg.com/736x/50/59/32/50593238ab2c8daabd30e11474f347d1.jpg",
    guidance:
      "Check with a local repair provider about the type of work, estimated cost and turnaround time before making a trip.",
  },
  {
    name: "Recycle",
    tagline: "Consider the material.",
    description: "For textiles beyond reuse, learn how to prepare and sort responsibly.",
    image: "https://i.pinimg.com/736x/90/b6/22/90b62293ad8f22bc7ffe97d8b2dc96c1.jpg",
    guidance:
      "Textile collection rules vary. Confirm which materials are accepted and how items should be prepared.",
  },
  {
    name: "Donate",
    tagline: "Make a thoughtful handover.",
    description: "Pass on clean, wearable pieces that meet a collection's current needs.",
    image: "https://i.pinimg.com/736x/b6/60/c8/b660c89d43597f457b040f21f83ddda8.jpg",
    guidance:
      "Contact the receiving organisation first to confirm accepted items, condition requirements and drop-off details.",
  },
];

export default function CircularChoices({ onAddProduct, onExploreRepair }) {
  const [selectedChoice, setSelectedChoice] = useState(null);

  const exploreChoice = (choice) => {
    if (choice.name === "Resell") {
      onAddProduct();
      return;
    }

    if (choice.name === "Repair") {
      onExploreRepair();
      return;
    }

    setSelectedChoice(choice);
  };

  return (
    <main className="circular-choices-page">
      <header className="circular-choices-heading">
        <span>CIRCULAR CHOICES</span>
        <h1>Every piece has possibilities.</h1>
        <p>
          A loose stitch is not the end of a story. Find a thoughtful way to
          keep your clothes in use, or give their materials another purpose.
        </p>
      </header>

      <section className="circular-choices-grid" aria-label="Ways to keep clothes in use">
        {circularChoices.map((choice) => (
          <article className="circular-choice-card" key={choice.name}>
            <img
              src={choice.image}
              alt={`${choice.name} clothing`}
              loading="lazy"
            />
            <div className="circular-choice-content">
              <h2>{choice.name}</h2>
              <p className="circular-choice-tagline">{choice.tagline}</p>
              <p className="circular-choice-description">{choice.description}</p>
              <button type="button" onClick={() => exploreChoice(choice)}>
                Explore {choice.name.toLowerCase()}
              </button>
            </div>
          </article>
        ))}
      </section>

      <aside className="circular-choice-note">
        <h2>Better decisions begin with honest information.</h2>
        <p>
          Prioritise reuse and repair where practical. Check each provider’s
          accepted items and collection rules before making a journey.
        </p>
      </aside>

      {selectedChoice && (
        <div
          className="circular-choice-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedChoice(null);
            }
          }}
        >
          <section
            className="circular-choice-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="circular-choice-modal-title"
          >
            <h2 id="circular-choice-modal-title">Explore {selectedChoice.name.toLowerCase()}</h2>
            <p>{selectedChoice.guidance}</p>
            <button type="button" onClick={() => setSelectedChoice(null)}>
              Got it
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
