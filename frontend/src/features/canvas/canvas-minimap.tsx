import { MiniMap, type MiniMapNodeProps } from "@xyflow/react";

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
	return (
		<MiniMap
			position="bottom-right"
			pannable
			zoomable
			nodeComponent={MinimapNode}
			nodeColor={(node) => (node.selected === true ? "#0D9488" : "#94A3B8")}
			maskColor="rgba(244, 245, 247, 0.85)"
			className="!m-8 rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm"
			onNodeClick={(_event, node) => {
				const branchId = Number(node.id);
				if (!Number.isNaN(branchId)) {
					onBranchSelect(branchId);
				}
			}}
		/>
	);
}
