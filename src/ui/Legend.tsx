export function Legend() {
  return (
    <div className="legend">
      <div className="legend-row">
        <span className="swatch" style={{ background: '#22c55e' }} />
        <span className="swatch" style={{ background: '#84cc16' }} />
        <span className="swatch" style={{ background: '#eab308' }} />
        <span className="swatch" style={{ background: '#f97316' }} />
        <span className="swatch" style={{ background: '#ef4444' }} />
        <span className="legend-label">fastest → slowest</span>
      </div>
      <p className="disclaimer">
        Measurements are HTTP round-trip time from your browser to each
        region's DynamoDB health-check endpoint, not ICMP ping. Results
        reflect your network at this moment.
      </p>
    </div>
  );
}
