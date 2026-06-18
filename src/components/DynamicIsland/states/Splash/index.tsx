import './styles.css';

export default function Splash() {
  return (
    <div className="splash-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
      <span
        style={{
          fontSize: '15px',
          fontWeight: 900,
          letterSpacing: '0.2em',
          background: 'linear-gradient(135deg, #df1f1a 0%, #e94e2a 30%, #faad29 70%, #fbb82b 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}
      >
        KALLOR
      </span>
    </div>
  );
}
