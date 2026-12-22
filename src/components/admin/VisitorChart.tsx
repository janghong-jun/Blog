"use client";

import { useEffect, useRef } from "react";
import * as echarts from "echarts";
import styles from "./VisitorChart.module.scss";

export interface VisitorChartRow {
  day: string;
  visits: number;
  unique_visitors: number;
}

interface VisitorChartProps {
  rows: VisitorChartRow[];
}

export function VisitorChart({ rows }: VisitorChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    const chart = echarts.init(chartRef.current);
    const orderedRows = [...rows].sort((a, b) => a.day.localeCompare(b.day));

    chart.setOption({
      animationDuration: 300,
      tooltip: { trigger: "axis" },
      legend: { data: ["방문자 수", "접속 횟수"], bottom: 0 },
      grid: { left: 48, right: 20, top: 24, bottom: 64 },
      xAxis: {
        type: "category",
        data: orderedRows.map((row) => row.day),
        axisLabel: { hideOverlap: true },
      },
      yAxis: { type: "value", minInterval: 1 },
      series: [
        {
          name: "방문자 수",
          type: "line",
          smooth: true,
          data: orderedRows.map((row) => row.unique_visitors),
          symbolSize: 8,
        },
        {
          name: "접속 횟수",
          type: "line",
          smooth: true,
          data: orderedRows.map((row) => row.visits),
          symbolSize: 8,
        },
      ],
    });

    const resizeObserver = new ResizeObserver(() => chart.resize());
    resizeObserver.observe(chartRef.current);

    return () => {
      resizeObserver.disconnect();
      chart.dispose();
    };
  }, [rows]);

  return (
    <div className={styles.chartSection}>
      <h2 className={styles.title}>방문자 추이</h2>
      <div
        ref={chartRef}
        className={styles.chart}
        role="img"
        aria-label="최근 일별 방문자 수와 접속 횟수 그래프"
      />
    </div>
  );
}
