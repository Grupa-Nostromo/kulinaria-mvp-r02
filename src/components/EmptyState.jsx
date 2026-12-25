export function EmptyState({ icon: Icon, title, description, action, secondaryAction, testId = 'empty-state' }) {
  return (
    <div className="empty-state" data-testid={testId}>
      <span className="empty-icon" aria-hidden="true">
        <Icon size={34} strokeWidth={1.7} />
      </span>
      <h3 className="empty-title">{title}</h3>
      <p className="empty-text">{description}</p>
      {(action || secondaryAction) && (
        <div className="empty-actions">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
