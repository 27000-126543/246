import ReactECharts from 'echarts-for-react';
import type { SimulationResults } from '@shared/types';

interface Props {
  results: SimulationResults;
}

export default function ThermalSpectrum({ results }: Props) {
  const { thermalSpectrum } = results;

  const option = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const p = params[0];
        return `波长: ${p.data[0].toFixed(1)} μm<br/>通量: ${p.data[1].toFixed(4)}`;
      },
    },
    grid: { left: '8%', right: '5%', top: '10%', bottom: '15%' },
    xAxis: {
      type: 'value',
      name: '波长 (μm)',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
    },
    yAxis: {
      type: 'value',
      name: '归一化通量',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
    },
    series: [{
      type: 'line',
      smooth: true,
      symbol: 'none',
      lineStyle: { color: '#D4AF37', width: 2 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(212, 175, 55, 0.3)' },
            { offset: 1, color: 'rgba(212, 175, 55, 0)' },
          ],
        },
      },
      data: thermalSpectrum.wavelength.map((w, i) => [w, thermalSpectrum.flux[i]]),
      markPoint: {
        data: [
          { type: 'max', name: '峰值' },
        ],
        itemStyle: { color: '#FF6B35' },
        label: { color: '#fff', fontSize: 10 },
      },
    }],
    graphic: [
      {
        type: 'text',
        left: '25%',
        top: '20%',
        style: {
          text: 'CO₂ 吸收带',
          fill: 'rgba(255,255,255,0.4)',
          fontSize: 10,
        },
      },
      {
        type: 'rect',
        left: '23%',
        top: '18%',
        shape: { width: 50, height: 12 },
        style: { fill: 'transparent', stroke: 'rgba(255,255,255,0.2)', lineWidth: 1 },
      },
    ],
  };

  return <ReactECharts option={option} style={{ height: '300px' }} />;
}
