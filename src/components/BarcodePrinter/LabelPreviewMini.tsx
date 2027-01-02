'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BarcodeFormat,
  BarcodeProductData,
  BarcodeTemplateData,
  LabelElement,
} from './types';
import {
  renderBarcodeSvgString,
  renderQrSvgString,
  resolveElementValue,
  round2,
} from './utils';

interface QrElementViewProps {
  value: string;
  color?: string;
  background?: string;
  errorLevel?: 'L' | 'M' | 'Q' | 'H';
  includeText?: boolean;
  fontSize?: number;
}

export const QrElementView: React.FC<QrElementViewProps> = ({
  value,
  color = '#000000',
  background = '#FFFFFF',
  errorLevel = 'M',
  includeText = false,
  fontSize = 6,
}) => {
  const [svgHtml, setSvgHtml] = useState<string>('');

  useEffect(() => {
    let active = true;
    renderQrSvgString(value || 'SAMPLE', { color, background, errorLevel }).then((svg) => {
      if (active) setSvgHtml(svg);
    });
    return () => {
      active = false;
    };
  }, [value, color, background, errorLevel]);

  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center overflow-hidden"
      style={{ background: background || '#FFFFFF' }}
    >
      <div
        className="w-full flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full [&_svg]:block"
        style={{ height: includeText ? '82%' : '100%' }}
        dangerouslySetInnerHTML={{ __html: svgHtml }}
      />
      {includeText && (
        <div
          className="w-full text-center font-mono leading-none truncate px-0.5"
          style={{
            fontSize: `${Math.max(5, fontSize * 0.85)}pt`,
            color: color || '#000',
          }}
        >
          {value}
        </div>
      )}
    </div>
  );
};

interface BarcodeElementViewProps {
  value: string;
  format?: BarcodeFormat;
  showValue?: boolean;
  lineColor?: string;
  background?: string;
  barWidth?: number;
  fontSize?: number;
}

export const BarcodeElementView: React.FC<BarcodeElementViewProps> = ({
  value,
  format = 'CODE128',
  showValue = true,
  lineColor = '#000000',
  background = '#FFFFFF',
  barWidth = 1.6,
  fontSize = 8,
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const svgHtml = useMemo(() => {
    if (!mounted) return '';
    return renderBarcodeSvgString(value || 'PRD001001', {
      format,
      showValue,
      lineColor,
      background,
      barWidth,
      fontSize,
    });
  }, [mounted, value, format, showValue, lineColor, background, barWidth, fontSize]);

  return (
    <div
      className="w-full h-full flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full"
      style={{ background: background || '#FFFFFF' }}
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
};

interface LabelPreviewMiniProps {
  template: BarcodeTemplateData;
  product: BarcodeProductData;
  storeNameLabel: string;
  currencySymbol: string;
  defaultBarcodeFormat?: BarcodeFormat;
  targetWidthMm: number;
  targetHeightMm: number;
  pxPerMm: number;
  showCutGuides?: boolean;
  cornerRadiusMm?: number;
}

export const LabelPreviewMini: React.FC<LabelPreviewMiniProps> = ({
  template,
  product,
  storeNameLabel,
  currencySymbol,
  defaultBarcodeFormat = 'CODE128',
  targetWidthMm,
  targetHeightMm,
  pxPerMm,
  showCutGuides = true,
  cornerRadiusMm = 0,
}) => {
  const scaleX = targetWidthMm / (template.labelWidth || targetWidthMm);
  const scaleY = targetHeightMm / (template.labelHeight || targetHeightMm);
  const sorted = useMemo(
    () => [...template.elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)),
    [template.elements]
  );

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: `${targetWidthMm * pxPerMm}px`,
        height: `${targetHeightMm * pxPerMm}px`,
        background: template.backgroundColor || '#FFFFFF',
        borderRadius: `${cornerRadiusMm * pxPerMm}px`,
        border: template.borderEnabled
          ? `${Math.max(0.5, (template.borderWidth || 0.2) * pxPerMm)}px solid ${template.borderColor || '#CBD5E1'}`
          : showCutGuides
          ? '1px dashed #94A3B8'
          : 'none',
        boxSizing: 'border-box',
      }}
    >
      {sorted.map((el: LabelElement) => {
        const leftPx = round2(el.x * scaleX * pxPerMm);
        const topPx = round2(el.y * scaleY * pxPerMm);
        const widthPx = round2(el.width * scaleX * pxPerMm);
        const heightPx = round2(el.height * scaleY * pxPerMm);
        const commonStyle: React.CSSProperties = {
          position: 'absolute',
          left: `${leftPx}px`,
          top: `${topPx}px`,
          width: `${widthPx}px`,
          height: `${heightPx}px`,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          zIndex: el.zIndex || 1,
          boxSizing: 'border-box',
        };

        if (el.type === 'rect') {
          return (
            <div
              key={el.id}
              style={{
                ...commonStyle,
                backgroundColor: el.backgroundColor || 'transparent',
                border: el.borderWidth
                  ? `${Math.max(0.5, el.borderWidth * pxPerMm)}px solid ${el.borderColor || '#111827'}`
                  : undefined,
                borderRadius: el.borderRadius ? `${el.borderRadius * pxPerMm}px` : undefined,
              }}
            />
          );
        }

        if (el.type === 'line') {
          return (
            <div
              key={el.id}
              style={{
                ...commonStyle,
                backgroundColor: el.backgroundColor || el.color || '#CBD5E1',
                minHeight: '1px',
              }}
            />
          );
        }

        if (el.type === 'barcode') {
          const val = resolveElementValue(el, product, storeNameLabel, currencySymbol);
          const fmt = product.barcodeFormat || el.barcodeFormat || defaultBarcodeFormat;
          return (
            <div key={el.id} style={commonStyle}>
              <BarcodeElementView
                value={val || product.productCode}
                format={fmt}
                showValue={el.showValue}
                lineColor={el.color || '#000000'}
                background={el.backgroundColor || '#FFFFFF'}
                barWidth={el.barWidth}
                fontSize={el.fontSize}
              />
            </div>
          );
        }

        if (el.type === 'qrcode') {
          const val = resolveElementValue(el, product, storeNameLabel, currencySymbol);
          return (
            <div key={el.id} style={commonStyle}>
              <QrElementView
                value={val || product.productCode}
                color={el.color || '#000000'}
                background={el.backgroundColor || '#FFFFFF'}
                errorLevel={el.qrErrorLevel}
                includeText={el.qrIncludeText}
                fontSize={el.fontSize}
              />
            </div>
          );
        }

        const textVal = resolveElementValue(el, product, storeNameLabel, currencySymbol);
        if (!textVal) return null;

        const fontSizePx = Math.max(4, (el.fontSize || 8) * 0.352778 * pxPerMm * scaleY);
        const justify =
          el.textAlign === 'center'
            ? 'center'
            : el.textAlign === 'right'
            ? 'flex-end'
            : 'flex-start';

        return (
          <div
            key={el.id}
            style={{
              ...commonStyle,
              display: 'flex',
              alignItems: 'center',
              justifyContent: justify,
              textAlign: el.textAlign || 'left',
              fontFamily: el.fontFamily || 'Inter, Arial, sans-serif',
              fontSize: `${fontSizePx}px`,
              fontWeight:
                el.fontWeight === 'bold'
                  ? 700
                  : el.fontWeight === 'semibold'
                  ? 600
                  : el.fontWeight === 'medium'
                  ? 500
                  : 400,
              fontStyle: el.fontStyle || 'normal',
              color: el.color || '#0F172A',
              backgroundColor: el.backgroundColor || 'transparent',
              textDecoration: el.strikethrough ? 'line-through' : 'none',
              lineHeight: 1.15,
              padding: `0 ${Math.max(1, 0.4 * pxPerMm)}px`,
              overflow: 'hidden',
              whiteSpace: (el.maxLines || 1) > 1 ? 'normal' : 'nowrap',
              wordBreak: 'break-word',
            }}
          >
            {textVal}
          </div>
        );
      })}
    </div>
  );
};
