import CryptoJS from 'crypto-js';

/**
 * Utilidades para encriptar y desencriptar datos de conexiones
 */

export interface EncryptedData {
  data: string;
  timestamp: number;
  version: string;
  checksum: string;
}

export interface ExportData {
  connections: any[];
  metadata: {
    exportDate: string;
    appVersion: string;
    totalConnections: number;
  };
}

/**
 * Encripta los datos de conexiones con una contraseña
 */
export function encryptConnections(connections: any[], password: string): EncryptedData {
  try {
    // Crear datos de exportación con metadata
    const exportData: ExportData = {
      connections: connections.map(conn => ({
        ...conn,
        // Marcar que la contraseña está encriptada
        passwordEncrypted: true
      })),
      metadata: {
        exportDate: new Date().toISOString(),
        appVersion: '1.0.0',
        totalConnections: connections.length
      }
    };

    // Convertir a JSON
    const jsonData = JSON.stringify(exportData);
    
    // Crear checksum para verificar integridad
    const checksum = CryptoJS.SHA256(jsonData).toString();
    
    // Encriptar los datos
    const encrypted = CryptoJS.AES.encrypt(jsonData, password).toString();
    
    return {
      data: encrypted,
      timestamp: Date.now(),
      version: '1.0.0',
      checksum
    };
  } catch (error) {
    console.error('Error encrypting connections:', error);
    throw new Error('Error al encriptar las conexiones');
  }
}

/**
 * Desencripta los datos de conexiones con una contraseña
 */
export function decryptConnections(encryptedData: EncryptedData, password: string): ExportData {
  try {
    // Desencriptar los datos
    const decryptedBytes = CryptoJS.AES.decrypt(encryptedData.data, password);
    const decryptedData = decryptedBytes.toString(CryptoJS.enc.Utf8);
    
    if (!decryptedData) {
      throw new Error('Contraseña incorrecta o datos corruptos');
    }
    
    // Parsear JSON
    const exportData: ExportData = JSON.parse(decryptedData);
    
    // Verificar checksum si está disponible
    if (encryptedData.checksum) {
      const calculatedChecksum = CryptoJS.SHA256(decryptedData).toString();
      if (calculatedChecksum !== encryptedData.checksum) {
        throw new Error('Los datos han sido modificados o están corruptos');
      }
    }
    
    // Validar estructura de datos
    if (!exportData.connections || !Array.isArray(exportData.connections)) {
      throw new Error('Formato de archivo inválido');
    }
    
    return exportData;
  } catch (error) {
    console.error('Error decrypting connections:', error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Error al desencriptar las conexiones');
  }
}

/**
 * Genera una contraseña segura sugerida
 */
export function generateSecurePassword(length: number = 16): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    password += charset[randomIndex];
  }
  
  return password;
}

/**
 * Valida la fortaleza de una contraseña
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;
  
  // Longitud mínima
  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('La contraseña debe tener al menos 8 caracteres');
  }
  
  // Contiene mayúsculas
  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Incluye al menos una letra mayúscula');
  }
  
  // Contiene minúsculas
  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Incluye al menos una letra minúscula');
  }
  
  // Contiene números
  if (/[0-9]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Incluye al menos un número');
  }
  
  // Contiene símbolos
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Incluye al menos un símbolo especial');
  }
  
  // Longitud adicional
  if (password.length >= 12) {
    score += 1;
  }
  
  return {
    isValid: score >= 4,
    score,
    feedback
  };
}