import { MiniMap, type MiniMapNodeProps } from "@xyflow/react";
import { useTheme } from "next-themes";

type CanvasMinimapProps = {
	onBranchSelect: (branchId: number) => void;
};

function MinimapNode({
	id,
	x,
	y,
	width,
	height,
	color,
	selected,
	className,
	onClick,
}: MiniMapNodeProps) {
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: SVG minimap node rect inside ReactFlow MiniMap
		<rect
			x={x}
			y={y}
			width={width}
			height={height}
			rx={4}
			fill={color}
			stroke={selected ? "#0D9488" : "#E2E5EA"}
			strokeWidth={selected ? 2 : 1}
			className={className}
			data-testid={`minimap-node-${id}`}
			onClick={(event) => onClick?.(event, id)}
		/>
	);
}

export function CanvasMinimap({ onBranchSelect }: CanvasMinimapProps) {
	const { resolvedTheme } = useTheme();
	const isDark = resolvedTheme === "dark";

	return (
		<MiniMap
			position="bottom-right"
			pannable
			zoomable
			nodeComponent={MinimapNode}
			nodeColor={(node) =>
				node.selected === true
					? isDark
						? "#14B8A6"
						: "#0D9488"
					: isDark
						? "#475569"
						: "#94A3B8"
			}
			maskColor={
				isDark ? "rgba(18, 21, 26, 0.85)" : "rgba(244, 245, 247, 0.85)"
			}
			className="!m-8 rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm dark:border-[#2A3140] dark:bg-[#1A1F26]"
			onNodeClick={(_event, node) => {
				const branchId = Number(node.id);
				if (!Number.isNaN(branchId)) {
					onBranchSelect(branchId);
				}
			}}
		/>
	);
}
