import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface ParsedData {
  fileName: string;
  fileSize: number;
  data: any[];
  headers: string[];
}

export function parseCSV(file: File): Promise<ParsedData> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          reject(new Error(results.errors[0].message));
        } else {
          resolve({
            fileName: file.name,
            fileSize: file.size,
            data: results.data,
            headers: results.meta.fields || [],
          });
        }
      },
      error: (error) => reject(error),
    });
  });
}

export function parseExcel(file: File): Promise<ParsedData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) throw new Error("Could not read file data");
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(worksheet, { defval: null });

        let headers: string[] = [];
        if (json.length > 0) {
          headers = Object.keys(json[0] as object);
        }

        resolve({
          fileName: file.name,
          fileSize: file.size,
          data: json,
          headers,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsBinaryString(file);
  });
}

export function parseJSON(file: File): Promise<ParsedData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const parsed = JSON.parse(text);
        let data: any[] = [];
        if (Array.isArray(parsed)) {
          data = parsed;
        } else if (typeof parsed === "object" && parsed !== null) {
          if (Array.isArray((parsed as any).data)) {
            data = (parsed as any).data;
          } else {
            data = [parsed];
          }
        } else {
          throw new Error("JSON must contain an array or a standard object list");
        }

        let headers: string[] = [];
        if (data.length > 0) {
          headers = Object.keys(data[0]);
        }

        resolve({
          fileName: file.name,
          fileSize: file.size,
          data,
          headers,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsText(file);
  });
}

export async function parseFile(file: File): Promise<ParsedData> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "csv") {
    return parseCSV(file);
  } else if (extension === "xlsx" || extension === "xls") {
    return parseExcel(file);
  } else if (extension === "json") {
    return parseJSON(file);
  } else {
    throw new Error(`Unsupported file type: .${extension}`);
  }
}
