'use client';

import React from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Download, FileSpreadsheet, FileJson, FileText } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import * as XLSX from 'xlsx';
import FileSaver from 'file-saver';

interface ExportResultsMenuProps {
  results: any[] | null;
  query: string;
  disabled?: boolean;
}

export function ExportResultsMenu({ results, query, disabled = false }: ExportResultsMenuProps) {
  if (!results || results.length === 0 || disabled) {
    return (
      <Button 
        variant="outline" 
        size="sm" 
        disabled={true}
        className="bg-[#333] border-[#555] text-gray-500"
      >
        <Download className="w-4 h-4 mr-2" />
        Exportar
      </Button>
    );
  }

  // Función para generar nombre de archivo basado en la consulta
  const generateFilename = () => {
    // Extraer las primeras palabras de la consulta
    const words = query.trim().split(/\s+/).slice(0, 3).join('_');
    
    // Limpiar y limitar longitud
    const cleanName = words
      .replace(/[^a-zA-Z0-9_]/g, '_')
      .replace(/_{2,}/g, '_')
      .substring(0, 30);
    
    // Añadir timestamp
    const now = new Date();
    const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    
    return `query_${cleanName}_${timestamp}`;
  };

  // Exportar a CSV
  const exportToCSV = () => {
    try {
      const filename = generateFilename();
      
      // Convertir a CSV
      const headers = Object.keys(results[0]).join(',');
      const rows = results.map(row => 
        Object.values(row).map(value => 
          value === null ? '' : 
          typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : 
          value
        ).join(',')
      );
      
      const csv = [headers, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      FileSaver.saveAs(blob, `${filename}.csv`);
      
      toast({
        title: "Exportación exitosa",
        description: "Resultados exportados en formato CSV",
        variant: "default",
      });
    } catch (error) {
      console.error('Error exporting to CSV:', error);
      toast({
        title: "Error al exportar",
        description: "No se pudieron exportar los resultados en formato CSV",
        variant: "destructive",
      });
    }
  };

  // Exportar a Excel
  const exportToExcel = () => {
    try {
      const filename = generateFilename();
      
      // Crear libro de trabajo
      const worksheet = XLSX.utils.json_to_sheet(results);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
      
      // Generar archivo
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      FileSaver.saveAs(blob, `${filename}.xlsx`);
      
      toast({
        title: "Exportación exitosa",
        description: "Resultados exportados en formato Excel",
        variant: "default",
      });
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      toast({
        title: "Error al exportar",
        description: "No se pudieron exportar los resultados en formato Excel",
        variant: "destructive",
      });
    }
  };

  // Exportar a JSON
  const exportToJSON = () => {
    try {
      const filename = generateFilename();
      const json = JSON.stringify(results, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      FileSaver.saveAs(blob, `${filename}.json`);
      
      toast({
        title: "Exportación exitosa",
        description: "Resultados exportados en formato JSON",
        variant: "default",
      });
    } catch (error) {
      console.error('Error exporting to JSON:', error);
      toast({
        title: "Error al exportar",
        description: "No se pudieron exportar los resultados en formato JSON",
        variant: "destructive",
      });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          size="sm"
          className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
        >
          <Download className="w-4 h-4 mr-2" />
          Exportar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-[#1f1f1f] border-[#333333] text-gray-100">
        <DropdownMenuItem 
          onClick={exportToCSV}
          className="hover:bg-[#333] cursor-pointer"
        >
          <FileText className="w-4 h-4 mr-2 text-blue-400" />
          Exportar como CSV
        </DropdownMenuItem>
        
        <DropdownMenuItem 
          onClick={exportToExcel}
          className="hover:bg-[#333] cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 mr-2 text-green-400" />
          Exportar como Excel
        </DropdownMenuItem>
        
        <DropdownMenuItem 
          onClick={exportToJSON}
          className="hover:bg-[#333] cursor-pointer"
        >
          <FileJson className="w-4 h-4 mr-2 text-yellow-400" />
          Exportar como JSON
        </DropdownMenuItem>
        
        <DropdownMenuSeparator className="bg-[#444]" />
        
        <DropdownMenuItem className="text-gray-400 text-xs">
          {results.length} fila{results.length !== 1 ? 's' : ''} de resultados
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}