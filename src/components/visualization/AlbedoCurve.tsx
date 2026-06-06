import ReactECharts from 'echarts-for-react';
import type { SimulationResults } from '@shared/types';

interface Props {
  results: SimulationResults;
}

export default function AlbedoCurve({ results }: Props) {
  const { albedoCurve } = results;

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const p = params[0];
        return `第 ${p.data[0]} 天<br/>反照率: ${p.data[1].toFixed(3)}`;
      },
    },
    grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
    xAxis: {
      type: 'value',
      name: '时间 (天)',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
    },
    yAxis: {
      type: 'value',
      min: 0.2,
      max: 0.4,
      name: 'Bond 反照率',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
    },
    series: [{
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 4,
      lineStyle: { color: '#4FC3F7', width: 2 },
      itemStyle: { color: '#4FC3F7' },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(79, 195, 247, 0.3)' },
            { offset: 1, color: 'rgba(79, 195, 247, 0)' },
          ],
        },
      },
      data: albedoCurve.time.map((t, i) => [t, albedoCurve.albedo[i]]),
    }],
  };

  return <ReactECharts option={option} style={{ height: '300px' }} />;
}
