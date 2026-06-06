import { STATUS_LABELS, type TaskStatus } from '@shared/types';

interface StatusBadgeProps {
  status: TaskStatus;
}

const statusStyles: Record<TaskStatus, string> = {
  pending: 'bg-ice-500/20 text-ice-400 border-ice-500/30',
  validating: 'bg-ice-500/20 text-ice-400 border-ice-500/30',
  meshing: 'bg-stardust-gold/20 text-stardust-gold border-stardust-gold/30',
  radiating: 'bg-stardust-gold/20 text-stardust-gold border-stardust-gold/30',
  circulating: 'bg-stardust-gold/20 text-stardust-gold border-stardust-gold/30',
  spectrating: 'bg-stardust-gold/20 text-stardust-gold border-stardust-gold/30',
  completed: 'bg-habitable-500/20 text-habitable-400 border-habitable-500/30',
  failed: 'bg-red-500/20 text-red-400 border-red-500/30',
  rollback: 'bg-lava-500/20 text-lava-400 border-lava-500/30',
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${statusStyles[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
