import React from 'react';
import {
  AlertIcon,
  CheckCircleIcon,
  GearIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon
} from './Icons.jsx';

function renderInsightIcon(iconName) {
  switch (iconName) {
    case 'trash':
      return <TrashIcon size={19} />;
    case 'plus':
      return <PlusIcon size={19} />;
    case 'check':
      return <CheckCircleIcon size={19} />;
    case 'alert':
      return <AlertIcon size={19} />;
    case 'gear':
    default:
      return <GearIcon size={19} />;
  }
}

export default function ChangeInsights({ insights }) {
  return (
    <section
      className="insights-panel-card"
      aria-labelledby="change-insights-heading"
      data-testid="change-insights-panel"
    >
      <header className="insights-header">
        <div className="insights-title-row">
          <span className="insights-sparkle-icon">
            <SparklesIcon size={20} />
          </span>
          <h2 id="change-insights-heading" className="insights-heading">
            Change Insights
          </h2>
        </div>
        <span className="insights-scope-note">
          Rule-based summary derived from actual diff counts
        </span>
      </header>

      <div className="insights-grid">
        {insights.map((item) => (
          <article
            key={item.id}
            className={`insight-card is-${item.tone}`}
            data-testid="insight-card"
          >
            <span className={`insight-icon-wrap is-${item.tone}`}>
              {renderInsightIcon(item.icon)}
            </span>
            <div className="insight-content">
              <h3 className="insight-card-title">{item.title}</h3>
              <p className="insight-card-desc">{item.description}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
