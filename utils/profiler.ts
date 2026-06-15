export interface ColumnProfile {
  name: string;
  type: "numeric" | "categorical" | "datetime" | "text" | "boolean";
  nullCount: number;
  nullRate: number;
  uniqueCount: number;
  uniqueValues: { value: any; count: number }[];
  min?: number | string;
  max?: number | string;
  mean?: number;
  // Anomaly detection (numeric columns only): IQR-based outlier flagging
  anomalyCount?: number;
  anomalyRate?: number;
  anomalyBounds?: { lower: number; upper: number };
}

export interface DataProfile {
  fileName: string;
  fileSize: number;
  rowCount: number;
  columnCount: number;
  columns: ColumnProfile[];
}

export function profileData(fileName: string, fileSize: number, data: any[]): DataProfile {
  const rowCount = data.length;
  if (rowCount === 0) {
    return { fileName, fileSize, rowCount, columnCount: 0, columns: [] };
  }

  const sampleRow = data[0];
  const colNames = Object.keys(sampleRow);
  const columnCount = colNames.length;

  const columns: ColumnProfile[] = colNames.map((colName) => {
    let nullCount = 0;
    const valuesMap = new Map<any, number>();
    const nonNullValues: any[] = [];

    data.forEach((row) => {
      const val = row[colName];
      if (
        val === null ||
        val === undefined ||
        val === "" ||
        (typeof val === "number" && isNaN(val))
      ) {
        nullCount++;
      } else {
        nonNullValues.push(val);
        valuesMap.set(val, (valuesMap.get(val) || 0) + 1);
      }
    });

    const nullRate = rowCount > 0 ? nullCount / rowCount : 0;
    const uniqueCount = valuesMap.size;

    // Sort unique values by frequency to extract top 10
    const sortedUniques = Array.from(valuesMap.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Infer column type
    let inferredType: "numeric" | "categorical" | "datetime" | "text" | "boolean" = "text";

    // Check if boolean-like
    const uniqueVals = Array.from(valuesMap.keys());
    const isBoolLike = uniqueVals.every((v) => {
      if (typeof v === "boolean") return true;
      if (v === 0 || v === 1) return true;
      if (typeof v === "string") {
        const lower = v.toLowerCase();
        return ["true", "false", "yes", "no", "t", "f"].includes(lower);
      }
      return false;
    });

    // Check if numeric
    let numericCount = 0;
    let numericSum = 0;
    let minVal: number | undefined;
    let maxVal: number | undefined;
    const numericValues: number[] = [];

    nonNullValues.forEach((v) => {
      const num = Number(v);
      if (!isNaN(num) && typeof v !== "boolean") {
        numericCount++;
        numericSum += num;
        numericValues.push(num);
        if (minVal === undefined || num < minVal) minVal = num;
        if (maxVal === undefined || num > maxVal) maxVal = num;
      }
    });

    const isNumeric =
      nonNullValues.length > 0 && numericCount / nonNullValues.length > 0.8;

    // Check if datetime
    let datetimeCount = 0;
    const dateRegex = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/;
    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

    nonNullValues.forEach((v) => {
      if (typeof v === "string") {
        if (
          dateRegex.test(v) ||
          isoRegex.test(v) ||
          (!isNaN(Date.parse(v)) && isNaN(Number(v)))
        ) {
          datetimeCount++;
        }
      } else if (v instanceof Date) {
        datetimeCount++;
      }
    });

    const isDatetime =
      nonNullValues.length > 0 && datetimeCount / nonNullValues.length > 0.8;

    if (isNumeric) {
      inferredType = "numeric";
    } else if (isDatetime) {
      inferredType = "datetime";
    } else if (isBoolLike && uniqueCount <= 3) {
      inferredType = "boolean";
    } else if (uniqueCount < 20 || (rowCount > 0 && uniqueCount / rowCount < 0.15)) {
      inferredType = "categorical";
    } else {
      inferredType = "text";
    }

    const profile: ColumnProfile = {
      name: colName,
      type: inferredType,
      nullCount,
      nullRate,
      uniqueCount,
      uniqueValues: sortedUniques,
    };

    if (inferredType === "numeric") {
      profile.min = minVal;
      profile.max = maxVal;
      profile.mean =
        numericValues.length > 0 ? numericSum / numericValues.length : 0;

      // IQR-based anomaly detection: flag values outside [Q1 - 1.5*IQR, Q3 + 1.5*IQR]
      if (numericValues.length >= 4) {
        const sorted = [...numericValues].sort((a, b) => a - b);
        const quantile = (q: number) => {
          const pos = (sorted.length - 1) * q;
          const base = Math.floor(pos);
          const rest = pos - base;
          return sorted[base + 1] !== undefined
            ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
            : sorted[base];
        };
        const q1 = quantile(0.25);
        const q3 = quantile(0.75);
        const iqr = q3 - q1;
        const lower = q1 - 1.5 * iqr;
        const upper = q3 + 1.5 * iqr;
        const anomalyCount = sorted.filter((v) => v < lower || v > upper).length;

        profile.anomalyCount = anomalyCount;
        profile.anomalyRate = anomalyCount / sorted.length;
        profile.anomalyBounds = { lower, upper };
      }
    } else if (nonNullValues.length > 0) {
      const sortedStrings = nonNullValues.map((v) => String(v)).sort();
      profile.min = sortedStrings[0];
      profile.max = sortedStrings[sortedStrings.length - 1];
    }

    return profile;
  });

  return {
    fileName,
    fileSize,
    rowCount,
    columnCount,
    columns,
  };
}
