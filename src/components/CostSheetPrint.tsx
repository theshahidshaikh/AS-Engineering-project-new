import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Quotation, FormulaConfig } from '../types';
import { AsLogo } from './AsLogo';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { formatDateToDDMMYYYY } from '../utils/calculations';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import logoImg from '../logo.png';

interface CostSheetPrintProps {
  quotation: Quotation;
  config: FormulaConfig;
  onBack: () => void;
}

export default function CostSheetPrint({
  quotation,
  config,
  onBack,
}: CostSheetPrintProps) {
  const printAreaRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const isInIframe = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch (e) {
      return true;
    }
  }, []);

  const handleDownloadPDF = async () => {
    const element = document.getElementById("cost-sheet-print-layout");
    if (!element) return;

    setIsDownloading(true);

    const loadImage = (src: string): Promise<HTMLImageElement> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(e);
        img.src = src;
      });
    };

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageW = 210;
    const pageH = 297;
    const margin = 8;

    // Draw single high-contrast dark border (matching aesthetic of printable-sheet-border)
    doc.setLineWidth(0.5);
    doc.setDrawColor(23, 23, 23); // Neutral-900 / dark graphite
    doc.rect(margin, margin, pageW - 2 * margin, pageH - 2 * margin);

    // Load assets asynchronously
    let logoLoaded: HTMLImageElement | null = null;
    try {
      logoLoaded = await loadImage(logoImg);
    } catch (err) {
      console.warn("Logo failed to load, PDF will proceed without logo image:", err);
    }

    let stampLoaded: HTMLImageElement | null = null;
    if (config.companyStamp) {
      try {
        stampLoaded = await loadImage(config.companyStamp);
      } catch (err) {
        console.warn("Stamp failed to load, PDF will proceed with fallback seal:", err);
      }
    }

    let sigLoaded: HTMLImageElement | null = null;
    if (config.companySignature) {
      try {
        sigLoaded = await loadImage(config.companySignature);
      } catch (err) {
        console.warn("Signature failed to load, PDF will proceed with fallback signature wave:", err);
      }
    }

    // 1. Company Header
    if (logoLoaded) {
      doc.addImage(logoLoaded, 'PNG', 12, 8, 38, 23.3);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(0, 102, 204); // #0066cc brand color
    doc.text(config.companyName.toUpperCase(), 198, 16, { align: 'right' });

    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 80);
    doc.text(config.companyAddress.toUpperCase(), 198, 21, { align: 'right' });

    doc.text(`MO. ${config.companyPhone}  |  ${config.companyEmail.toLowerCase()}`, 198, 25, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(23, 23, 23);
    doc.text(`GSTIN: ${config.companyGst.toUpperCase()}`, 198, 29.5, { align: 'right' });

    // Dividing header line
    doc.setLineWidth(0.3);
    doc.setDrawColor(0, 0, 0);
    doc.line(8, 33.5, 202, 33.5);

    // 2. Document Title Banner
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 102, 204);
    doc.text("Cost Break Up Sheet of S.S.Pipe Pieces for Customer".toUpperCase(), 12, 38);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 23, 23);
    doc.text(`REV. DATE : ${formatDateToDDMMYYYY(quotation.date)}`, 198, 38, { align: 'right' });

    doc.line(8, 41.5, 202, 41.5);

    // 3. Customer/Party name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(110, 110, 110);
    doc.text("PARTY NAME:", 12, 46.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(23, 23, 23);
    const partyNameAddress = `${quotation.customer_name.toUpperCase()}, ${quotation.customer_address.toUpperCase()}`;
    doc.text(partyNameAddress, 34, 46.5);

    doc.line(8, 49.5, 202, 49.5);

    // 4. Primary Costing Table (using standard autoTable)
    const costingHeaders = [
      ['ID\n(mm)', 'Thick\n(mm)', 'Grade', 'RM Rate\n/KG', 'Wastage\n%', 'Net RM\nCost', 'Labour\n/KG', 'Rejection\n%', 'O.H.\nCharges', 'P&F\nCharges', 'Profit\n(Rs./KG)', 'Total/KG\nRate', 'Final Rate\n/KG']
    ];

    const currentWastage = quotation.wastage_percent !== undefined ? quotation.wastage_percent : 0.10;
    const costingRows = [
      [
        quotation.outer_diameter.toString(),
        quotation.thickness.toString(),
        quotation.material_grade_name.toUpperCase(),
        `Rs. ${quotation.rm_rate_per_kg}`,
        `${currentWastage.toFixed(2)}%`,
        `Rs. ${quotation.net_rm_cost}`,
        `Rs. ${quotation.labour_cost_per_kg}`,
        `${quotation.rejection_percent.toFixed(1)}%`,
        `Rs. ${quotation.overhead_charges}`,
        `Rs. ${quotation.packing_charges}`,
        `Rs. ${quotation.profit_amount}`,
        `Rs. ${quotation.total_per_kg_rate}`,
        `Rs. ${quotation.final_rate_per_kg.toFixed(2)}`
      ]
    ];

    autoTable(doc, {
      startY: 51.5,
      head: costingHeaders,
      body: costingRows,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        font: 'helvetica',
        halign: 'center',
        valign: 'middle',
        textColor: [23, 23, 23],
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
        cellPadding: 2.2, // Taller rows, better padding
      },
      headStyles: {
        fillColor: [243, 244, 246], // Nice soft light-gray background (gray-100)
        textColor: [17, 24, 39], // High contrast dark charcoal text (gray-950)
        fontStyle: 'bold',
        fontSize: 7,
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
      },
      bodyStyles: {
        fillColor: [255, 255, 255], // Clean white default
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
      },
      columnStyles: {
        2: { fontStyle: 'bold', lineColor: [23, 23, 23], lineWidth: 0.35 },
        10: { fontStyle: 'bold', textColor: [21, 128, 61], fillColor: [240, 246, 240], lineColor: [23, 23, 23], lineWidth: 0.35 }, // soft quiet green highlight for profit
        12: { fontStyle: 'bold', fillColor: [229, 231, 235], textColor: [17, 24, 39], lineColor: [23, 23, 23], lineWidth: 0.35 } // final rate column highlighted with gray-200
      },
      margin: { left: 8, right: 8 },
      tableWidth: 194
    });

    const mainTableEndY = (doc as any).lastAutoTable.finalY + 4;

    // 5. Split Section: Side-by-Side Left / Right columns
    // Left Section (Labour lists and totals)
    doc.setFillColor(245, 247, 250);
    doc.rect(8, mainTableEndY, 95, 6, 'F');
    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.rect(8, mainTableEndY, 95, 6, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(23, 23, 23);
    doc.text("LABOUR COST BREAK-UP PER KG.", 8 + 47.5, mainTableEndY + 4.2, { align: 'center' });

    const labourHeaders = [['Process', 'Rate (Rs.)']];
    const labourRows = defaultProcesses.map(p => [
      p.process_name.toUpperCase(),
      p.cost_per_kg.toFixed(2)
    ]);
    labourRows.push([
      'TOTAL LABOUR COST / KG',
      `Rs. ${totalLabourCost.toFixed(2)}`
    ]);

    autoTable(doc, {
      startY: mainTableEndY + 6,
      head: labourHeaders,
      body: labourRows,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        font: 'helvetica',
        textColor: [23, 23, 23],
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
        cellPadding: 1.8,
      },
      headStyles: {
        fillColor: [243, 244, 246], // light neutral gray
        textColor: [17, 24, 39],
        fontStyle: 'bold',
        halign: 'left',
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
      },
      columnStyles: {
        0: { cellWidth: 65, halign: 'left', lineColor: [23, 23, 23], lineWidth: 0.35 },
        1: { cellWidth: 30, halign: 'right', fontStyle: 'bold', lineColor: [23, 23, 23], lineWidth: 0.35 }
      },
      didParseCell: function (data) {
        if (data.row.index === labourRows.length - 1) {
          data.cell.styles.fillColor = [243, 244, 246] as any; // light gray highlight (gray-100)
          data.cell.styles.textColor = [17, 24, 39] as any; // dark charcoal text
          data.cell.styles.fontStyle = 'bold';
        }
      },
      margin: { left: 8 },
      tableWidth: 95
    });

    const leftTableEndY = (doc as any).lastAutoTable.finalY + 3.5;

    const summariesRows = [
      ['TOTAL PER KG COST', `Rs. ${quotation.final_rate_per_kg.toFixed(2)}`],
      ['1 METER COST', `Rs. ${quotation.rate_per_meter.toFixed(2)}`],
      ['PER MM RATE', `Rs. ${quotation.rate_per_mm.toFixed(4)}`],
      ['FINAL PER MM RATE', `Rs. ${quotation.rate_per_mm.toFixed(4)}`]
    ];

    autoTable(doc, {
      startY: leftTableEndY,
      body: summariesRows,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        font: 'helvetica',
        textColor: [23, 23, 23],
        lineColor: [23, 23, 23],
        lineWidth: 0.35,
        cellPadding: 1.8,
      },
      columnStyles: {
        0: { cellWidth: 65, halign: 'left', fontStyle: 'bold', textColor: [80, 80, 80], lineColor: [23, 23, 23], lineWidth: 0.35 },
        1: { cellWidth: 30, halign: 'right', fontStyle: 'bold', lineColor: [23, 23, 23], lineWidth: 0.35 }
      },
      didParseCell: function (data) {
        if (data.row.index === 3) {
          data.cell.styles.fillColor = [229, 231, 235] as any; // grey-200 highlight
          data.cell.styles.textColor = [17, 24, 39] as any; // high contrast dark text
          data.cell.styles.fontStyle = 'bold';
        }
      },
      margin: { left: 8 },
      tableWidth: 95
    });

    const leftColEndY = (doc as any).lastAutoTable.finalY;

    // Right side column layout, tracking starting y coordinates
    let rY = mainTableEndY;

    // Right segment 1: Drawing Box
    doc.setFillColor(245, 247, 250);
    doc.rect(107, rY, 95, 6, 'F');
    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.rect(107, rY, 95, 6, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text("Drg. No", 107 + 11.5, rY + 4.2, { align: 'center' });
    doc.text("Rev.", 130 + 6, rY + 4.2, { align: 'center' });
    doc.text("Description", 142 + 30, rY + 4.2, { align: 'center' });

    doc.setFillColor(255, 255, 255);
    doc.rect(107, rY + 6, 95, 9, 'F');
    doc.rect(107, rY + 6, 95, 9, 'S');
    doc.line(130, rY + 6, 130, rY + 15);
    doc.line(142, rY + 6, 142, rY + 15);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39); // Gray-950 instead of blue
    doc.text(quotation.drg_no || 'N/A', 107 + 11.5, rY + 11.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(quotation.rev_no !== undefined ? quotation.rev_no.toString() : '0', 130 + 6, rY + 11.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(23, 23, 23);
    const rightDescStr = quotation.description || 'S.S. PIPE PIECES FOR CUSTOMER';
    const splitRightDesc = doc.splitTextToSize(rightDescStr.toUpperCase(), 56);
    doc.setFontSize(6.5);
    const rightDescLineCount = splitRightDesc.length;
    const rightDescTextHeight = rightDescLineCount * 3.5;
    const rightDescStartY = rY + 6 + (9 - rightDescTextHeight) / 2 + 2.5;
    doc.text(splitRightDesc, 144, rightDescStartY);

    rY = rY + 15 + 3.5;

    // Right segment 2: Final Rate Labour Box
    doc.setFillColor(245, 247, 250);
    doc.rect(107, rY, 95, 6, 'F');
    doc.rect(107, rY, 95, 6, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text("FINAL RATE LABOUR PER PIPE", 107 + 47.5, rY + 4.2, { align: 'center' });

    doc.setFillColor(249, 250, 251); // Soft light-gray background (gray-50)
    doc.rect(107, rY + 6, 95, 10, 'F');
    doc.rect(107, rY + 6, 95, 10, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(23, 23, 23);
    const formulaL1 = `${quotation.labour_cost_per_kg.toFixed(1)} Rs/KG  x  ${pipe_weight.toFixed(2)} KG/pipe  =  `;
    const formulaL2 = `Rs. ${quotation.labour_cost_per_pipe.toFixed(2)}`;
    const labourEntireText = formulaL1 + formulaL2;
    const labourEntireWidth = doc.getTextWidth(labourEntireText);
    const startLabourX = 107 + (95 - labourEntireWidth) / 2;

    doc.text(formulaL1, startLabourX, rY + 12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39); // Gray-950 text
    doc.text(formulaL2, startLabourX + doc.getTextWidth(formulaL1), rY + 12);

    rY = rY + 16 + 3.5;

    // Right segment 3: Final Rate Per MM
    doc.setFillColor(245, 247, 250);
    doc.rect(107, rY, 95, 6, 'F');
    doc.rect(107, rY, 95, 6, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text("FINAL RATE PER MM.", 107 + 47.5, rY + 4.2, { align: 'center' });

    doc.setFillColor(255, 255, 255);
    doc.rect(107, rY + 6, 95, 10, 'F');
    doc.setFillColor(229, 231, 235); // Highlight structural rate side box in light-gray (gray-200)
    doc.rect(107 + 78, rY + 6, 17, 10, 'F');
    doc.setLineWidth(0.25);
    doc.setDrawColor(23, 23, 23);
    doc.rect(107, rY + 6, 95, 10, 'S');
    doc.line(107 + 62, rY + 6, 107 + 62, rY + 16);
    doc.line(107 + 78, rY + 6, 107 + 78, rY + 16);

    doc.setFontSize(6.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 100, 100);
    const labelSpecs = `ID ${quotation.outer_diameter} X T ${quotation.thickness.toFixed(2)} MM X L ${quotation.length_mm} X ${quotation.material_grade_name.toUpperCase()}`;
    doc.text(labelSpecs, 109, rY + 12);

    doc.setFontSize(7);
    doc.text("PER MM", 107 + 70, rY + 12, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39); // Gray-950 high contrast rate value
    doc.setFont('helvetica', 'bold');
    doc.text(quotation.rate_per_mm.toFixed(2), 107 + 86.5, rY + 12.5, { align: 'center' });

    rY = rY + 16 + 3.5;

    // Right segment 4: Final Rate Per Pipe highlighted
    doc.setFillColor(229, 231, 235); // Nice soft light-gray background (gray-200)
    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.rect(107, rY, 95, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 24, 39); // Gray-950 high contrast text
    doc.text("FINAL RATE PER PIPE", 107 + 47.5, rY + 4.2, { align: 'center' });

    doc.setFillColor(249, 250, 251); // Premium light-gray background highlight (gray-50)
    doc.rect(107, rY + 6, 95, 13, 'F');
    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.rect(107, rY + 6, 95, 13, 'S');

    doc.setFontSize(9);
    doc.setTextColor(23, 23, 23);
    doc.setFont('helvetica', 'normal');

    const pipeFormulaText = `${quotation.rate_per_mm.toFixed(2)}  x  ${quotation.length_mm}  =  `;
    const pipePriceText = `Rs. ${quotation.final_pipe_price.toFixed(2)}`;
    const fTotalW = doc.getTextWidth(pipeFormulaText) + doc.getTextWidth(pipePriceText);
    const startingFormulaX = 107 + (95 - fTotalW) / 2;

    doc.text(pipeFormulaText, startingFormulaX, rY + 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 39); // Highlight final count with rich dark gray-950
    doc.text(pipePriceText, startingFormulaX + doc.getTextWidth(pipeFormulaText), rY + 14);

    rY = rY + 19 + 3.5;

    // Right segment 5: Notes
    doc.setFillColor(255, 255, 255);
    doc.rect(107, rY, 95, 7, 'F');
    doc.setLineWidth(0.25);
    doc.setDrawColor(23, 23, 23);
    doc.rect(107, rY, 95, 7, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(23, 23, 23);
    doc.text("NOTE: PAYMENT TERMS 0 DAYS FROM THE DATE OF INVOICE.", 107 + 47.5, rY + 4.5, { align: 'center' });

    rY = rY + 7;

    let bottomSectionStartY = Math.max(leftColEndY, rY) + 5;

    // 6. Bottom footer elements
    // Handle pagination elegantly if limits breached
    if (bottomSectionStartY > 225) {
      doc.addPage();
      doc.setLineWidth(0.5);
      doc.setDrawColor(23, 23, 23);
      doc.rect(margin, margin, pageW - 2 * margin, pageH - 2 * margin);
      bottomSectionStartY = 16;
    }

    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.line(margin, bottomSectionStartY, pageW - margin, bottomSectionStartY);

    // Terms & Conditions block
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(23, 23, 23);
    doc.text("TERMS & CONDITIONS:", 12, bottomSectionStartY + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(80, 80, 80);

    let termsY = bottomSectionStartY + 11.5;

    const termsLinesList = [
      "1. GOODS ONCE SOLD WILL NOT BE TAKEN BACK.",
      "2. INTEREST @18% P.A. WILL BE CHARGED IF PAYMENT IS NOT MADE WITHIN DUE DATE.",
      "3. OUR RISK AND RESPONSIBILITY CEASES AS SOON AS THE GOODS LEAVE OUR PREMISES.",
      "4. \"SUBJECT TO 'KARAD' JURISDICTION ONLY. E.&O.E.\""
    ];

    termsLinesList.forEach((line) => {
      const splitLine = doc.splitTextToSize(line, 95);
      doc.text(splitLine, 12, termsY);
      termsY += splitLine.length * 3.5;
    });

    // Elegant grouped Card on the right side for Signature & Stamp (No box border as requested)
    const cardX = 117;
    const cardY = bottomSectionStartY + 4;
    const cardW = 85;
    const cardH = 32;

    // Header label: "For, A S ENGINEERING WORK" centered
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 23, 23);
    const companyDisplay = (config.companyName || 'A S ENGINEERING WORK').toUpperCase();
    doc.text(`For, ${companyDisplay}`, cardX + cardW / 2, cardY + 4.5, { align: 'center' });

    // Underline company name
    const docTextWidth = doc.getTextWidth(`For, ${companyDisplay}`);
    const forTextWidth = doc.getTextWidth(`For, `);
    const lineStartX = cardX + cardW / 2 - docTextWidth / 2 + forTextWidth;
    const lineEndX = cardX + cardW / 2 + docTextWidth / 2;
    doc.setLineWidth(0.35);
    doc.setDrawColor(23, 23, 23);
    doc.line(lineStartX, cardY + 5.2, lineEndX, cardY + 5.2);

    // Overlapping center coordinates
    const centerX = cardX + cardW / 2;
    const centerY = cardY + 16;

    // Render stamp & signature relative to card positions (Both are centered so they overlap perfectly!)
    if (stampLoaded) {
      doc.addImage(stampLoaded, 'PNG', centerX - 13, centerY - 12.5, 26, 26);
    } else {
      // Draw fallback stamp centered
      try {
        doc.setDrawColor(124, 58, 237); // Vibrant purple-600 to match user's image exactly
        doc.setLineWidth(0.4);
        doc.circle(centerX, centerY, 10.5);
        doc.circle(centerX, centerY, 8.5);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(4.2);
        doc.setTextColor(124, 58, 237);
        doc.text("A S ENGINEERING", centerX, centerY - 2.8, { align: 'center' });
        doc.text("WORK", centerX, centerY, { align: 'center' });
        doc.text("KARAD", centerX, centerY + 2.8, { align: 'center' });
      } catch (stampErr) {
        console.warn("Fallback stamp draw err:", stampErr);
      }
    }

    if (sigLoaded) {
      // Draw signature overlapping the stamp
      doc.addImage(sigLoaded, 'PNG', centerX - 17.5, centerY - 8.5, 35, 17);
    } else {
      // Draw fallback signature lines centered
      try {
        doc.setDrawColor(79, 70, 229); // Premium indigo-600
        doc.setLineWidth(0.35);
        doc.line(centerX - 14, centerY + 2, centerX + 14, centerY - 1);
        doc.line(centerX - 12, centerY - 1, centerX + 16, centerY + 2);
      } catch (sigErr) {
        console.warn("Fallback signature draw err:", sigErr);
      }
    }

    // Footer label: "(Authorised Signatory)" centered
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(23, 23, 23);
    doc.text("(Authorised Signatory)", centerX, cardY + cardH - 1.5, { align: 'center' });

    // Save and export PDF containing native vector-styled selectable text
    const docFilename = `Cost_Sheet_${quotation.quote_no || 'Draft'}_${quotation.customer_name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    try {
      doc.save(docFilename);
    } catch (saveErr) {
      console.error("PDF download saving error:", saveErr);
      alert("Failed to download PDF. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  // Intermediate calculations to match details format
  const pipe_weight = useMemo(() => {
    return (quotation.weight_per_meter * quotation.length_mm) / 1000;
  }, [quotation]);

  const defaultProcesses = quotation.labour_processes;
  const totalLabourCost = defaultProcesses.reduce((a, b) => a + b.cost_per_kg, 0);

  // Responsive scaling for mobile preview
  const [containerWidth, setContainerWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 800
  );
  const [fitToScreen, setFitToScreen] = useState<boolean>(true);

  useEffect(() => {
    const handleResize = () => setContainerWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const scaleFactor = useMemo(() => {
    if (!fitToScreen || containerWidth >= 850) return 1;
    const availableWidth = Math.max(containerWidth - 24, 280);
    const rawScale = availableWidth / 794;
    return Math.min(Math.max(rawScale, 0.35), 1);
  }, [containerWidth, fitToScreen]);

  return (
    <div id="cost-sheet-print-container" className="space-y-6">
      {/* Interaction Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-between items-center bg-slate-50 p-3 sm:p-4 border border-slate-200/50 rounded-xl max-w-5xl mx-auto print:hidden">
        <button
          id="sheet-back-btn"
          onClick={onBack}
          className="px-3 py-1.5 border border-slate-200 text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-50 rounded-lg flex items-center space-x-1.5 text-xs font-semibold cursor-pointer transition-colors shadow-xs shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Ledger List</span>
        </button>

        {isInIframe && (
          <div className="text-[11px] font-medium text-blue-800 bg-blue-50/80 border border-blue-200/60 px-3 py-1.5 rounded-lg text-center">
            📄 Directly click <strong>Download PDF</strong> below to export this cost sheet perfectly!
          </div>
        )}

        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={() => setFitToScreen(!fitToScreen)}
            className={`px-3 py-2 border rounded-lg text-xs font-bold flex items-center space-x-1 shadow-sm cursor-pointer transition-colors ${
              fitToScreen 
                ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' 
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
            title="Toggle between fitting document to mobile screen width or 100% full scale"
          >
            <span>{fitToScreen ? '📱 Fit Screen' : '🔍 100% Zoom'}</span>
          </button>

          <button
            id="sheet-trigger-print-btn"
            onClick={handleDownloadPDF}
            disabled={isDownloading}
            className={`px-4 py-2 border rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm cursor-pointer transition-colors ${
              isDownloading 
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600'
            }`}
          >
            {isDownloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download PDF</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* PRINT-ONLY CSS */}
      <style>{`
        /* Avoid oklch() color spaces breaking html2canvas by redefining Tailwind CSS properties to standard hex values inside print layout */
        #cost-sheet-print-layout, #cost-sheet-print-layout * {
          --color-slate-50: #f8fafc !important;
          --color-slate-100: #f1f5f9 !important;
          --color-slate-200: #e2e8f0 !important;
          --color-slate-300: #cbd5e1 !important;
          --color-slate-400: #94a3b8 !important;
          --color-slate-500: #64748b !important;
          --color-slate-600: #475569 !important;
          --color-slate-700: #334155 !important;
          --color-slate-800: #1e293b !important;
          --color-slate-900: #0f172a !important;
          --color-slate-950: #020617 !important;

          --color-neutral-50: #fafafa !important;
          --color-neutral-100: #f5f5f5 !important;
          --color-neutral-200: #e5e5e5 !important;
          --color-neutral-300: #d4d4d4 !important;
          --color-neutral-400: #a3a3a3 !important;
          --color-neutral-500: #737373 !important;
          --color-neutral-600: #525252 !important;
          --color-neutral-700: #404040 !important;
          --color-neutral-800: #262626 !important;
          --color-neutral-900: #171717 !important;
          --color-neutral-950: #0a0a0a !important;

          --color-indigo-50: #e0e7ff !important;
          --color-indigo-100: #c7d2fe !important;
          --color-indigo-200: #a5b4fc !important;
          --color-indigo-300: #818cf8 !important;
          --color-indigo-400: #6366f1 !important;
          --color-indigo-500: #4f46e5 !important;
          --color-indigo-600: #4338ca !important;
          --color-indigo-700: #3730a3 !important;
          --color-indigo-800: #1e1b4b !important;

          --color-blue-50: #eff6ff !important;
          --color-blue-100: #dbeafe !important;
          --color-blue-200: #bfdbfe !important;
          --color-blue-300: #93c5fd !important;
          --color-blue-400: #60a5fa !important;
          --color-blue-500: #3b82f6 !important;
          --color-blue-600: #2563eb !important;
          --color-blue-700: #1d4ed8 !important;
          --color-blue-800: #1e40af !important;
          --color-blue-900: #1e3a8a !important;

          --color-red-50: #fef2f2 !important;
          --color-red-100: #fee2e2 !important;
          --color-red-500: #ef4444 !important;
          --color-red-600: #dc2626 !important;
          --color-red-700: #b91c1c !important;

          --color-emerald-50: #ecfdf5 !important;
          --color-emerald-100: #d1fae5 !important;
          --color-emerald-500: #10b981 !important;
          --color-emerald-600: #059669 !important;
          --color-emerald-700: #047857 !important;
        }

        @media print {
          body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          aside, nav, header, footer, .print\\:hidden, #nav-rail, #global-header, .no-print {
            display: none !important;
          }
          #cost-sheet-print-layout {
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 6mm !important;
            width: 210mm !important;
            height: 295mm !important;
            min-height: 295mm !important;
            max-height: 295mm !important;
            box-sizing: border-box !important;
          }
          #printable-sheet-border {
            border: 2px solid #000 !important;
            padding: 16px !important;
            height: 100% !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
        }
      `}</style>

      {/* PHYSICAL BREAK DOWN SHEET (Matches physical image layout) */}
      <div className="w-full overflow-x-auto flex justify-center py-2 print:p-0 print:m-0 print:overflow-visible">
        <div
          style={
            scaleFactor < 1
              ? {
                  width: '210mm',
                  height: `${Math.ceil(1115 * scaleFactor)}px`,
                  position: 'relative',
                  overflow: 'visible',
                  marginBottom: '12px',
                }
              : undefined
          }
          className="print:w-auto print:h-auto print:m-0"
        >
          <div
            id="cost-sheet-print-layout"
            className="bg-white border border-slate-300 p-[6mm] w-[210mm] h-[295mm] min-h-[295mm] max-h-[295mm] mx-auto text-slate-900 select-text relative flex flex-col justify-between overflow-hidden shadow-lg box-border select-all print:shadow-none print:border-none"
            style={
              scaleFactor < 1
                ? {
                    transform: `scale(${scaleFactor})`,
                    transformOrigin: 'top center',
                  }
                : undefined
            }
            ref={printAreaRef}
          >
        <div id="printable-sheet-border" className="border-2 border-neutral-900 p-3.5 flex flex-col justify-between font-sans h-full w-full box-border">
          
          {/* Company Header Block */}
          <div>
            <div id="company-main-header" className="flex justify-between items-center border-b border-neutral-900 pb-1.5">
              {/* Graphic Logo */}
              <div className="flex items-center text-neutral-900 pr-2 shrink-0">
                <AsLogo size={145} showText={false} />
              </div>
              
              {/* Company Info */}
              <div className="text-right font-sans">
                <h1 className="text-2xl font-black tracking-tight text-[#0066cc] uppercase">
                  {config.companyName}
                </h1>
                <p className="text-[11px] font-bold text-slate-600 mt-0.5 uppercase tracking-wide">
                  {config.companyAddress}
                </p>
                <div className="text-[11px] text-slate-600 mt-0.5 space-y-0.5">
                  <p>MO. <span className="text-neutral-950 font-black">{config.companyPhone}</span> | <span className="lowercase underline text-slate-850 font-bold">{config.companyEmail}</span></p>
                  <div className="pt-0.5 flex justify-end">
                    <span className="text-[10px] font-black text-neutral-955 tracking-wider bg-slate-50 px-1.5 py-0.5 border border-slate-300 uppercase">
                      GSTIN: {config.companyGst}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Document Title Banner */}
            <div className="grid grid-cols-4 border-b border-neutral-900 font-sans text-[11px] sm:text-[12.5px]">
              <div className="col-span-3 py-1 border-r border-neutral-900 text-[#0066cc] font-black text-center tracking-wider uppercase select-all leading-normal font-sans">
                Cost Break Up Sheet of S.S.Pipe Pieces for Customer
              </div>
              <div className="col-span-1 py-1 text-center text-neutral-950 font-bold leading-normal">
                <span className="font-extrabold text-slate-600">REV. DATE</span> : {formatDateToDDMMYYYY(quotation.date)}
              </div>
            </div>

            {/* General party info */}
            <div className="border-b border-neutral-900 py-1 px-2.5 flex items-baseline font-sans bg-slate-50/50">
              <span className="text-[11px] font-black tracking-wider text-slate-500 uppercase mr-2 font-sans">Party Name:</span>
              <span className="text-[12.5px] font-black text-neutral-955 underline underline-offset-2 decoration-neutral-400 select-all font-sans">
                {quotation.customer_name.toUpperCase()}, {quotation.customer_address.toUpperCase()}
              </span>
            </div>

            {/* Micro Columns Costing Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-center border-collapse text-[10px] font-sans border-2 border-neutral-900">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-950 font-extrabold uppercase text-[9px] tracking-wide border-b border-neutral-900">
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">ID (mm)</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Thick (mm)</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Grade</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle font-bold">RM Rate/KG</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle font-bold">Wastage %</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Net RM Cost</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Labour/KG</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Rejection %</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">O.H. Charges</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">P&F Charges</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle text-emerald-800 font-extrabold">Profit (₹/KG)</th>
                    <th className="py-1.25 px-1 border-r border-neutral-400 leading-normal align-middle">Total/KG Rate</th>
                    <th className="py-1.25 px-1 leading-normal align-middle">Final Rate/KG</th>
                  </tr>
                </thead>
                <tbody className="bg-white text-neutral-955 font-bold text-[11px] font-mono">
                  <tr className="bg-neutral-50 hover:bg-neutral-100/50 transition-colors">
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-black">{quotation.outer_diameter}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-black">{quotation.thickness}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 font-sans select-all font-black text-neutral-900 uppercase leading-normal align-middle">{quotation.material_grade_name}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">₹{quotation.rm_rate_per_kg}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">{(quotation.wastage_percent !== undefined ? quotation.wastage_percent : 0.10).toFixed(2)}%</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">₹{quotation.net_rm_cost}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">₹{quotation.labour_cost_per_kg}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">{quotation.rejection_percent.toFixed(1)}%</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">₹{quotation.overhead_charges}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 leading-normal align-middle font-normal">₹{quotation.packing_charges}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 bg-emerald-100/40 text-emerald-800 leading-normal align-middle font-black text-[11.5px]">₹{quotation.profit_amount}</td>
                    <td className="py-2 px-1 border-r border-neutral-400 text-slate-800 leading-normal align-middle font-normal">₹{quotation.total_per_kg_rate}</td>
                    <td className="py-2 px-1 text-neutral-950 font-extrabold bg-neutral-200 leading-normal align-middle text-[11.5px]">₹{quotation.final_rate_per_kg.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mid Section Columns Structure */}
            <div className="grid grid-cols-2 gap-4 mt-2">
              
              {/* Left Segment: Labour Costs Processes list */}
              <div className="space-y-2">
                <div className="border border-neutral-900 overflow-hidden bg-white">
                  <div className="bg-slate-50 border-b border-neutral-900 py-1 text-center font-bold font-sans text-[10px] tracking-wider text-slate-600 uppercase leading-normal">
                    Labour Cost Break-Up Per KG.
                  </div>
                  
                  {/* Grid layout instead of table to prevent html2canvas layout bugs */}
                  <div className="w-full text-left text-[11px] font-sans uppercase">
                    {/* Header */}
                    <div className="grid grid-cols-4 border-b border-neutral-900 font-bold text-[10px] text-slate-600 tracking-wide bg-slate-50/50">
                      <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 leading-normal text-left">Process</div>
                      <div className="col-span-1 py-1 px-2.5 leading-normal text-right">Rate (₹)</div>
                    </div>
                    {/* Rows */}
                    <div className="font-bold text-slate-750">
                      {defaultProcesses.map((lp) => (
                        <div key={lp.id} className="grid grid-cols-4 border-b border-neutral-900 hover:bg-slate-50/20">
                          <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 leading-normal text-left">{lp.process_name}</div>
                          <div className="col-span-1 py-1 px-2.5 text-right font-mono leading-normal">{lp.cost_per_kg.toFixed(2)}</div>
                        </div>
                      ))}
                      {/* Total row - highlighted in light gray */}
                      <div className="grid grid-cols-4 bg-neutral-100/90 text-neutral-950 font-mono font-black text-[11.5px] border-t border-neutral-900">
                        <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 uppercase tracking-wide leading-normal text-left">TOTAL LABOUR COST / kg</div>
                        <div className="col-span-1 py-1 px-2.5 text-right leading-normal">₹{totalLabourCost.toFixed(2)}</div>
                      </div>
                    </div>
                  </div>
                </div>
 
                {/* Summaries mini grid */}
                <div className="w-full text-left text-[11px] font-sans border border-neutral-900 font-bold bg-white">
                  <div className="grid grid-cols-4 border-b border-neutral-900">
                    <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 text-[9.5px] text-slate-500 uppercase tracking-wider">TOTAL PER KG COST</div>
                    <div className="col-span-1 py-1 px-2.5 text-right font-mono text-neutral-900 text-[11.5px]">₹{quotation.final_rate_per_kg.toFixed(2)}</div>
                  </div>
                  <div className="grid grid-cols-4 border-b border-neutral-900">
                    <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 text-[9.5px] text-slate-500 uppercase tracking-wider">1 METER COST</div>
                    <div className="col-span-1 py-1 px-2.5 text-right font-mono text-neutral-900 text-[11.5px]">₹{quotation.rate_per_meter.toFixed(2)}</div>
                  </div>
                  <div className="grid grid-cols-4 border-b border-neutral-900">
                    <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 text-[9.5px] text-slate-500 uppercase tracking-wider">PER MM RATE</div>
                    <div className="col-span-1 py-1 px-2.5 text-right font-mono text-neutral-900 text-[11.5px]">₹{quotation.rate_per_mm.toFixed(4)}</div>
                  </div>
                  <div className="grid grid-cols-4 bg-neutral-200 text-neutral-950 border-t border-neutral-900 font-black">
                    <div className="col-span-3 py-1 px-2.5 border-r border-neutral-900 text-[10px] uppercase tracking-wide">FINAL</div>
                    <div className="col-span-1 py-1 px-2.5 text-right font-mono text-sm">₹{quotation.rate_per_mm.toFixed(4)}</div>
                  </div>
                </div>
              </div>

              {/* Right Segment: Output Display Boxes */}
              <div className="space-y-2">
                {/* 1. Drawing Box */}
                <div className="w-full text-center border border-neutral-900 text-[11.5px] font-bold uppercase bg-white">
                  <div className="grid grid-cols-12 bg-slate-50 border-b border-neutral-900 font-bold text-slate-500 tracking-wide text-[9.5px]">
                    <div className="col-span-3 py-1 px-1.5 border-r border-neutral-900 leading-normal flex items-center justify-center">Drg. No</div>
                    <div className="col-span-2 py-1 px-1.5 border-r border-neutral-900 leading-normal flex items-center justify-center">Rev.</div>
                    <div className="col-span-7 py-1 px-1.5 leading-normal flex items-center justify-center">Description</div>
                  </div>
                  <div className="grid grid-cols-12 font-mono text-[11px] text-slate-800 bg-white">
                    <div className="col-span-3 py-1.5 px-1.5 border-r border-neutral-900 text-[#0066cc] font-sans font-bold leading-normal flex items-center justify-center">{quotation.drg_no || 'N/A'}</div>
                    <div className="col-span-2 py-1.5 px-1.5 border-r border-neutral-900 leading-normal flex items-center justify-center">{quotation.rev_no !== undefined ? quotation.rev_no : '0'}</div>
                    <div className="col-span-7 py-1.5 px-1.5 select-all font-sans italic font-bold leading-normal text-slate-900 flex items-center justify-center">{quotation.description || 'S.S. PIPE PIECES FOR CUSTOMER'}</div>
                  </div>
                </div>
 
                {/* 2. Final Rate Labour Box */}
                <div className="border border-neutral-900 overflow-hidden">
                  <div className="bg-slate-50 border-b border-neutral-900 text-center py-1 font-bold text-[9.5px] font-sans tracking-wide uppercase text-slate-600 leading-normal">
                    Final Rate Labour Per Pipe
                  </div>
                  <div className="p-1.5 px-2 text-center text-[11.5px] font-mono font-bold text-slate-900 bg-neutral-50 leading-normal select-all">
                    {quotation.labour_cost_per_kg.toFixed(1)} rs per kg X {pipe_weight.toFixed(2)} kg per pipe = <span className="inline-block bg-neutral-200 text-neutral-955 px-1.5 py-0.5 border border-neutral-300 font-black rounded-sm">RS {quotation.labour_cost_per_pipe.toFixed(2)}</span>
                  </div>
                </div>
 
                {/* 3. Final Rate Price MM. */}
                <div className="border border-neutral-900 overflow-hidden">
                  <div className="bg-slate-50 border-b border-neutral-900 text-center py-1 font-bold text-[9.5px] font-sans tracking-wide uppercase text-slate-600 leading-normal">
                    Final Rate Per MM.
                  </div>
                  <div className="grid grid-cols-12 text-[11px] font-bold text-slate-900 bg-white leading-normal font-mono divide-none">
                    <div className="col-span-8 p-1 px-2.5 text-left font-sans text-neutral-600 text-[9px] border-r border-neutral-900 self-center">
                      ID <span className="font-bold text-neutral-950 font-mono text-[11px]">{quotation.outer_diameter}</span> X T <span className="font-bold text-neutral-950 font-mono text-[11px]">{quotation.thickness.toFixed(2)} MM</span> X L <span className="font-bold text-neutral-950 font-mono text-[11px]">{quotation.length_mm}</span> X <span className="font-bold text-neutral-950 font-mono text-[10px]">{quotation.material_grade_name}</span>
                    </div>
                    <div className="col-span-2 p-1 text-center text-slate-500 text-[8.5px] font-sans font-bold uppercase tracking-tight self-center border-r border-neutral-900">
                      PER MM
                    </div>
                    <div className="col-span-2 p-1 text-center text-neutral-950 font-black bg-neutral-200 leading-normal text-[12.5px] flex items-center justify-center font-bold">
                      {quotation.rate_per_mm.toFixed(2)}
                    </div>
                  </div>
                </div>
 
                {/* 4. Final HIGHLIGHTS Price (Most framed section) */}
                <div className="border-2 border-neutral-900 overflow-hidden">
                  <div className="bg-neutral-200 text-neutral-955 border-b border-neutral-900 font-extrabold text-center py-1 uppercase tracking-wider text-[9.5px] leading-normal">
                    Final Rate Per Pipe
                  </div>
                  <div className="p-1.5 px-2.5 text-center font-mono bg-neutral-50 leading-normal">
                    <div id="final-rate-pipe-formula" className="text-base font-extrabold text-slate-900 select-all leading-normal">
                      {quotation.rate_per_mm.toFixed(2)} X {quotation.length_mm} = <span className="underline underline-offset-4 decoration-2 font-black text-lg text-neutral-950 font-mono">₹{quotation.final_pipe_price.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
 
                {/* 5. Invoice Terms banner */}
                <div className="p-1 px-2.5 bg-neutral-50 border border-neutral-955 text-center uppercase tracking-wide font-black text-[9px] font-sans text-neutral-900 leading-normal">
                  NOTE: PAYMENT TERMS 0 DAYS FROM THE DATE OF INVOICE.
                </div>
              </div>
            </div>
          </div>
            {/* Bank details and Terms bottom footer */}
          <div className="mt-2.5 pt-2 border-t border-neutral-900 space-y-2">
            
            {/* Bank detail block AND Stamp Container columns */}
            <div className="grid grid-cols-2 gap-4 items-end">
              
              {/* Left Column (Terms & Conditions shifted up to prevent overflow) */}
              <div id="quotation-terms" className="text-[9.5px] font-sans text-slate-650 space-y-1 bg-neutral-50/45 border border-neutral-400 p-2.5 rounded-md w-full max-w-[340px] box-border leading-relaxed">
                <div className="font-extrabold text-neutral-900 text-[10.5px] mb-1.5 uppercase font-sans border-b border-neutral-200 pb-0.5">
                  TERMS & CONDITIONS:
                </div>
                <div className="space-y-1 font-mono text-[8.2px] leading-snug text-slate-800">
                  <div className="flex items-start">
                    <span className="font-bold text-neutral-900 mr-1.5 shrink-0">1.</span>
                    <span>GOODS ONCE SOLD WILL NOT BE TAKEN BACK.</span>
                  </div>
                  <div className="flex items-start">
                    <span className="font-bold text-neutral-900 mr-1.5 shrink-0">2.</span>
                    <span>INTEREST @18% P.A. WILL BE CHARGED IF PAYMENT IS NOT MADE WITHIN DUE DATE.</span>
                  </div>
                  <div className="flex items-start">
                    <span className="font-bold text-neutral-900 mr-1.5 shrink-0">3.</span>
                    <span>OUR RISK AND RESPONSIBILITY CEASES AS SOON AS THE GOODS LEAVE OUR PREMISES.</span>
                  </div>
                  <div className="flex items-start">
                    <span className="font-bold text-neutral-900 mr-1.5 shrink-0">4.</span>
                    <span>"SUBJECT TO 'KARAD' JURISDICTION ONLY. E.&O.E."</span>
                  </div>
                </div>
              </div>

              {/* Stamp and Authorised Signature */}
              <div className="flex flex-col items-center justify-between text-center relative h-40 w-full max-w-[290px] ml-auto box-border select-none bg-transparent">
                
                <div className="text-[11px] sm:text-[11.5px] font-extrabold text-slate-900 tracking-wide font-sans uppercase relative z-30 select-none">
                  For, &nbsp; <span className="text-[12px] font-black text-slate-950 underline decoration-solid">{config.companyName || 'A S ENGINEERING WORK'}</span>
                </div>
                
                {/* Overlapping Stamp & Signature Container */}
                <div className="relative w-full h-[100px] flex items-center justify-center">
                  
                  {/* Stamp Graphic */}
                  <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                    {config.companyStamp ? (
                      <img
                        src={config.companyStamp}
                        alt="Company Stamp"
                        referrerPolicy="no-referrer"
                        className="h-24 w-auto object-contain opacity-80 mix-blend-multiply select-none"
                      />
                    ) : (
                      <div className="opacity-70 select-none">
                        <svg className="h-[90px] w-[90px] text-purple-700/85 font-black text-[9px] uppercase tracking-wider transform -rotate-12" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="2.5" />
                          <circle cx="50" cy="50" r="33" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 2" />
                          
                          {/* Upper Circular Text */}
                          <path id="stampPath" d="M 19 50 A 31 31 0 0 1 81 50" fill="none" />
                          <text fontFamily="Helvetica" fontWeight="bold">
                            <textPath href="#stampPath" startOffset="50%" textAnchor="middle">
                              A S ENGINEERING WORK
                            </textPath>
                          </text>
                          
                          {/* Lower Circular Text */}
                          <path id="stampPathLower" d="M 81 50 A 31 31 0 0 1 19 50" fill="none" />
                          <text fontFamily="Helvetica" fontWeight="bold">
                            <textPath href="#stampPathLower" startOffset="50%" textAnchor="middle">
                              * MALKAPUR-KARAD *
                            </textPath>
                          </text>

                          {/* Star or graphic in center */}
                          <polygon points="50,42 53,49 61,50 55,55 56,63 50,59 44,63 45,55 39,50 47,49" fill="none" stroke="currentColor" strokeWidth="1.5" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Hand-signature or custom digital signature */}
                  <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
                    {config.companySignature ? (
                      <img
                        src={config.companySignature}
                        alt="Digital Signature"
                        referrerPolicy="no-referrer"
                        className="h-22 max-w-[195px] object-contain mix-blend-multiply"
                      />
                    ) : (
                      <div className="h-22 w-48 flex items-center justify-center">
                        <svg className="h-16 w-32 text-indigo-600/95" viewBox="0 0 100 30" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M5,22 C15,5 25,25 35,12 C45,5 55,27 65,15 C75,5 82,25 90,15" strokeLinecap="round" />
                          <path d="M15,10 Q35,3 55,25 T95,12" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                  </div>

                </div>

                <div className="text-[10px] font-bold text-[#171717] relative z-30 font-sans">
                  (Authorised Signatory)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
  );
}
