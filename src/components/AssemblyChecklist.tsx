import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  Package,
  Shield,
  Zap,
  Heart,
  Sparkles,
  Clock,
} from 'lucide-react';
import type { Part, PartType } from '../types';
import { PART_TYPE_NAMES } from '../data/defaultConfig';
import type { GameConfig } from '../types';

type RiskLevel = 'pass' | 'warning' | 'danger';

interface CheckItem {
  id: string;
  label: string;
  status: RiskLevel;
  details: string[];
  icon: React.ReactNode;
}

interface AssemblyChecklistProps {
  selectedParts: Record<PartType, Part | null>;
  stats: {
    totalWeight: number;
    totalEnergy: number;
    totalSkillSlots: number;
    maxDurability: number;
    isOverloaded: boolean;
    compatibilityIssues: string[];
    activeSetBonuses: string[];
  };
  config: GameConfig;
  onConfirm: () => void;
  onCancel: () => void;
  robotName: string;
}

const SLOT_ORDER: PartType[] = ['head', 'body', 'arm', 'leg', 'core', 'tool'];

function getLevelStyles(level: RiskLevel) {
  switch (level) {
    case 'pass':
      return {
        bg: 'bg-neon-green/10',
        border: 'border-neon-green/30',
        text: 'text-neon-green',
        icon: <CheckCircle className="w-5 h-5 text-neon-green" />,
      };
    case 'warning':
      return {
        bg: 'bg-neon-orange/10',
        border: 'border-neon-orange/30',
        text: 'text-neon-orange',
        icon: <AlertTriangle className="w-5 h-5 text-neon-orange" />,
      };
    case 'danger':
      return {
        bg: 'bg-neon-red/10',
        border: 'border-neon-red/30',
        text: 'text-neon-red',
        icon: <XCircle className="w-5 h-5 text-neon-red" />,
      };
  }
}

function getOverallLevel(items: CheckItem[]): RiskLevel {
  if (items.some((i) => i.status === 'danger')) return 'danger';
  if (items.some((i) => i.status === 'warning')) return 'warning';
  return 'pass';
}

function getLevelLabel(level: RiskLevel): string {
  switch (level) {
    case 'pass':
      return '通过';
    case 'warning':
      return '警告';
    case 'danger':
      return '危险';
  }
}

export function AssemblyChecklist({
  selectedParts,
  stats,
  config,
  onConfirm,
  onCancel,
  robotName,
}: AssemblyChecklistProps) {
  const checkItems = useMemo<CheckItem[]>(() => {
    const items: CheckItem[] = [];

    const missingParts = SLOT_ORDER.filter((type) => selectedParts[type] === null);
    if (missingParts.length === 0) {
      items.push({
        id: 'missing',
        label: '缺失部位',
        status: 'pass',
        details: ['所有部位均已装配零件'],
        icon: <Package className="w-5 h-5" />,
      });
    } else if (selectedParts.core === null) {
      items.push({
        id: 'missing',
        label: '缺失部位',
        status: 'danger',
        details: [
          `核心零件缺失（必须装配）`,
          ...missingParts
            .filter((p) => p !== 'core')
            .map((p) => `${PART_TYPE_NAMES[p]} 未装配`),
        ],
        icon: <Package className="w-5 h-5" />,
      });
    } else {
      items.push({
        id: 'missing',
        label: '缺失部位',
        status: 'warning',
        details: missingParts.map((p) => `${PART_TYPE_NAMES[p]} 未装配`),
        icon: <Package className="w-5 h-5" />,
      });
    }

    if (stats.compatibilityIssues.length === 0) {
      items.push({
        id: 'compatibility',
        label: '兼容冲突',
        status: 'pass',
        details: ['所有零件兼容良好'],
        icon: <Shield className="w-5 h-5" />,
      });
    } else {
      items.push({
        id: 'compatibility',
        label: '兼容冲突',
        status: 'danger',
        details: stats.compatibilityIssues,
        icon: <Shield className="w-5 h-5" />,
      });
    }

    const overloadRatio = stats.totalEnergy / config.overloadRules.threshold;
    if (!stats.isOverloaded) {
      items.push({
        id: 'overload',
        label: '超载风险',
        status: overloadRatio > 0.8 ? 'warning' : 'pass',
        details:
          overloadRatio > 0.8
            ? [
                `当前能耗: ${stats.totalEnergy} / ${config.overloadRules.threshold}`,
                `已接近超载阈值 (${Math.round(overloadRatio * 100)}%)`,
              ]
            : [
                `当前能耗: ${stats.totalEnergy} / ${config.overloadRules.threshold}`,
                `运行安全 (${Math.round(overloadRatio * 100)}%)`,
              ],
        icon: <Zap className="w-5 h-5" />,
      });
    } else {
      items.push({
        id: 'overload',
        label: '超载风险',
        status: 'danger',
        details: [
          `能量超载！当前能耗: ${stats.totalEnergy} / ${config.overloadRules.threshold}`,
          `性能下降 ${config.overloadRules.performancePenalty}%`,
          `耐久损耗增加 ${config.overloadRules.durabilityPenalty} 点/任务`,
        ],
        icon: <Zap className="w-5 h-5" />,
      });
    }

    const installedParts = Object.values(selectedParts).filter(Boolean) as Part[];
    if (installedParts.length === 0) {
      items.push({
        id: 'durability',
        label: '最低零件耐久',
        status: 'warning',
        details: ['请先装配零件'],
        icon: <Heart className="w-5 h-5" />,
      });
    } else {
      const minDurabilityPart = installedParts.reduce((min, part) =>
        part.durability < min.durability ? part : min
      );
      const durabilityRatio = minDurabilityPart.durability / minDurabilityPart.maxDurability;
      let durLevel: RiskLevel = 'pass';
      let durDetails: string[] = [];

      if (durabilityRatio < 0.3) {
        durLevel = 'danger';
        durDetails = [
          `${minDurabilityPart.name} 耐久度: ${minDurabilityPart.durability}/${minDurabilityPart.maxDurability}`,
          `耐久度过低 (${Math.round(durabilityRatio * 100)}%)，建议修复或更换`,
        ];
      } else if (durabilityRatio < 0.6) {
        durLevel = 'warning';
        durDetails = [
          `${minDurabilityPart.name} 耐久度: ${minDurabilityPart.durability}/${minDurabilityPart.maxDurability}`,
          `耐久度中等 (${Math.round(durabilityRatio * 100)}%)`,
        ];
      } else {
        durLevel = 'pass';
        durDetails = [
          `${minDurabilityPart.name} 耐久度: ${minDurabilityPart.durability}/${minDurabilityPart.maxDurability}`,
          `状态良好 (${Math.round(durabilityRatio * 100)}%)`,
        ];
      }

      items.push({
        id: 'durability',
        label: '最低零件耐久',
        status: durLevel,
        details: durDetails,
        icon: <Heart className="w-5 h-5" />,
      });
    }

    if (stats.activeSetBonuses.length === 0) {
      items.push({
        id: 'sets',
        label: '套装激活情况',
        status: 'warning',
        details: ['暂无激活的套装效果，装配同系列零件可获得额外加成'],
        icon: <Sparkles className="w-5 h-5" />,
      });
    } else {
      items.push({
        id: 'sets',
        label: '套装激活情况',
        status: 'pass',
        details: stats.activeSetBonuses.map((setId) => {
          const setConfig = config.setBonuses[setId];
          return setConfig
            ? `${setConfig.name}: ${setConfig.description}`
            : `未知套装: ${setId}`;
        }),
        icon: <Sparkles className="w-5 h-5" />,
      });
    }

    return items;
  }, [selectedParts, stats, config]);

  const overallLevel = getOverallLevel(checkItems);
  const levelStyles = getLevelStyles(overallLevel);
  const canProceed = overallLevel !== 'danger' && selectedParts.core !== null;

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`p-4 rounded-lg border ${levelStyles.bg} ${levelStyles.border} flex items-center justify-between`}
      >
        <div className="flex items-center gap-3">
          {levelStyles.icon}
          <div>
            <p className={`font-bold ${levelStyles.text}`}>
              综合评估: {getLevelLabel(overallLevel)}
            </p>
            <p className="text-sm text-white/60">
              {robotName ? `机器人名称: ${robotName}` : '请在下一步命名机器人'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-white/60">
          <Clock className="w-4 h-4" />
          <span>{new Date().toLocaleTimeString('zh-CN')}</span>
        </div>
      </motion.div>

      <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 scrollbar-thin">
        {checkItems.map((item, index) => {
          const itemStyles = getLevelStyles(item.status);
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`p-4 rounded-lg border ${itemStyles.bg} ${itemStyles.border}`}
            >
              <div className="flex items-start gap-3">
                <div className={itemStyles.text}>{item.icon}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <p className={`font-bold ${itemStyles.text}`}>{item.label}</p>
                    {itemStyles.icon}
                  </div>
                  <ul className="space-y-1">
                    {item.details.map((detail, idx) => (
                      <li key={idx} className="text-sm text-white/70 flex items-start gap-2">
                        <span className="text-white/40">•</span>
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {overallLevel === 'danger' && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-sm text-neon-red text-center"
        >
          存在严重问题，请修复后再继续组装
        </motion.p>
      )}

      <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
        <button onClick={onCancel} className="btn btn-ghost">
          返回修改
        </button>
        <button
          onClick={onConfirm}
          className="btn btn-primary"
          disabled={!canProceed}
        >
          确认装配
        </button>
      </div>
    </div>
  );
}
