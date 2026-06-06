import ReactECharts from 'echarts-for-react';
import type { SimulationResults } from '@shared/types';

interface Props {
  results: SimulationResults;
}

export default function TemperatureMap({ results }: Props) {
  const { temperatureDistribution } = results;
  const rows = temperatureDistribution.length;
  const cols = temperatureDistribution[0]?.length || 0;
  
  const minTemp = Math.min(...temperatureDistribution.flat());
  const maxTemp = Math.max(...temperatureDistribution.flat());

  const data = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const lon = (j / cols) * 360 - 180;
      const lat = 90 - (i / rows) * 180;
      data.push([lon, lat, temperatureDistribution[i][j]]);
    }
  }

  const option = {
    tooltip: {
      formatter: (params: any) => {
        return `经度: ${params.data[0].toFixed(0)}°<br/>纬度: ${params.data[1].toFixed(0)}°<br/>温度: ${params.data[2].toFixed(1)} K`;
      },
    },
    grid: { left: '5%', right: '5%', top: '10%', bottom: '10%' },
    xAxis: {
      type: 'value',
      min: -180,
      max: 180,
      axisLabel: {
        formatter: '{value}°',
        color: 'rgba(255,255,255,0.5)',
        fontSize: 10,
      },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
      name: '经度',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      min: -90,
      max: 90,
      axisLabel: {
        formatter: '{value}°',
        color: 'rgba(255,255,255,0.5)',
        fontSize: 10,
      },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
      name: '纬度',
      nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
    },
    visualMap: {
      min: minTemp,
      max: maxTemp,
      calculable: true,
      orient: 'vertical',
      right: '2%',
      top: 'center',
      text: ['高温', '低温'],
      textStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      inRange: {
        color: ['#4FC3F7', '#26A69A', '#D4AF37', '#FF6B35', '#F44336'],
      },
    },
    series: [{
      type: 'heatmap',
      data: data,
      itemStyle: {
        borderWidth: 0,
      },
      blurSize: 4,
      progressive: 1000,
      animation: false,
    }],
  };

  return <ReactECharts option={option} style={{ height: '350px' }} />;
}
