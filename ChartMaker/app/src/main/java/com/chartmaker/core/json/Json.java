package com.chartmaker.core.json;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Minimal, dependency-free JSON reader/writer (pure Java, runs on the JVM and on Android).
 * Objects are LinkedHashMap (key order preserved), arrays are ArrayList, numbers are Long or Double,
 * plus String, Boolean and null.
 */
public final class Json {

    public static final class JsonException extends Exception {
        public JsonException(String m) { super(m); }
    }

    private Json() {}

    // ------------------------------------------------------------------ parsing

    public static Object parse(String text) throws JsonException {
        if (text == null) throw new JsonException("Texto vazio");
        Parser p = new Parser(text);
        p.skipBom();
        p.ws();
        Object v = p.value();
        p.ws();
        if (p.pos < p.s.length()) throw p.err("Conteúdo extra após o fim do JSON");
        return v;
    }

    private static final class Parser {
        final String s;
        int pos = 0;
        Parser(String s) { this.s = s; }

        void skipBom() { if (s.length() > 0 && s.charAt(0) == '﻿') pos = 1; }

        JsonException err(String m) {
            int line = 1, col = 1;
            for (int i = 0; i < pos && i < s.length(); i++) {
                if (s.charAt(i) == '\n') { line++; col = 1; } else col++;
            }
            return new JsonException(m + " (linha " + line + ", coluna " + col + ")");
        }

        void ws() {
            while (pos < s.length()) {
                char c = s.charAt(pos);
                if (c == ' ' || c == '\t' || c == '\n' || c == '\r') pos++; else break;
            }
        }

        Object value() throws JsonException {
            if (pos >= s.length()) throw err("Fim inesperado do JSON");
            char c = s.charAt(pos);
            switch (c) {
                case '{': return object();
                case '[': return array();
                case '"': return string();
                case 't': expect("true"); return Boolean.TRUE;
                case 'f': expect("false"); return Boolean.FALSE;
                case 'n': expect("null"); return null;
                default:
                    if (c == '-' || (c >= '0' && c <= '9')) return number();
                    throw err("Caractere inesperado '" + c + "'");
            }
        }

        void expect(String lit) throws JsonException {
            if (!s.startsWith(lit, pos)) throw err("Esperado '" + lit + "'");
            pos += lit.length();
        }

        Map<String, Object> object() throws JsonException {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            pos++; // {
            ws();
            if (pos < s.length() && s.charAt(pos) == '}') { pos++; return m; }
            while (true) {
                ws();
                if (pos >= s.length() || s.charAt(pos) != '"') throw err("Esperada chave de objeto entre aspas");
                String k = string();
                ws();
                if (pos >= s.length() || s.charAt(pos) != ':') throw err("Esperado ':'");
                pos++;
                ws();
                m.put(k, value());
                ws();
                if (pos >= s.length()) throw err("Objeto não terminado");
                char c = s.charAt(pos++);
                if (c == ',') continue;
                if (c == '}') return m;
                throw err("Esperado ',' ou '}'");
            }
        }

        List<Object> array() throws JsonException {
            List<Object> l = new ArrayList<Object>();
            pos++; // [
            ws();
            if (pos < s.length() && s.charAt(pos) == ']') { pos++; return l; }
            while (true) {
                ws();
                l.add(value());
                ws();
                if (pos >= s.length()) throw err("Array não terminado");
                char c = s.charAt(pos++);
                if (c == ',') continue;
                if (c == ']') return l;
                throw err("Esperado ',' ou ']'");
            }
        }

        String string() throws JsonException {
            StringBuilder sb = new StringBuilder();
            pos++; // opening quote
            while (true) {
                if (pos >= s.length()) throw err("String não terminada");
                char c = s.charAt(pos++);
                if (c == '"') return sb.toString();
                if (c == '\\') {
                    if (pos >= s.length()) throw err("Escape incompleto");
                    char e = s.charAt(pos++);
                    switch (e) {
                        case '"': sb.append('"'); break;
                        case '\\': sb.append('\\'); break;
                        case '/': sb.append('/'); break;
                        case 'b': sb.append('\b'); break;
                        case 'f': sb.append('\f'); break;
                        case 'n': sb.append('\n'); break;
                        case 'r': sb.append('\r'); break;
                        case 't': sb.append('\t'); break;
                        case 'u':
                            if (pos + 4 > s.length()) throw err("Escape \\u incompleto");
                            try {
                                sb.append((char) Integer.parseInt(s.substring(pos, pos + 4), 16));
                            } catch (NumberFormatException ex) {
                                throw err("Escape \\u inválido");
                            }
                            pos += 4;
                            break;
                        default: throw err("Escape inválido '\\" + e + "'");
                    }
                } else {
                    sb.append(c);
                }
            }
        }

        Object number() throws JsonException {
            int start = pos;
            if (s.charAt(pos) == '-') pos++;
            boolean isFloat = false;
            while (pos < s.length()) {
                char c = s.charAt(pos);
                if (c >= '0' && c <= '9') pos++;
                else if (c == '.' || c == 'e' || c == 'E' || c == '+' || c == '-') { isFloat = true; pos++; }
                else break;
            }
            String t = s.substring(start, pos);
            try {
                if (!isFloat) {
                    try { return Long.valueOf(Long.parseLong(t)); }
                    catch (NumberFormatException ex) { return Double.valueOf(Double.parseDouble(t)); }
                }
                return Double.valueOf(Double.parseDouble(t));
            } catch (NumberFormatException ex) {
                pos = start;
                throw err("Número inválido '" + t + "'");
            }
        }
    }

    // ------------------------------------------------------------------ writing

    /** Serializes. When pretty, containers are indented; arrays made only of scalars stay on one line. */
    public static String write(Object v, boolean pretty) {
        StringBuilder sb = new StringBuilder();
        try {
            writeValue(sb, v, pretty, 0);
        } catch (IllegalArgumentException e) {
            throw e;
        }
        return sb.toString();
    }

    private static boolean isScalar(Object o) {
        return !(o instanceof Map) && !(o instanceof List);
    }

    @SuppressWarnings("unchecked")
    private static void writeValue(StringBuilder sb, Object v, boolean pretty, int depth) {
        if (v == null) { sb.append("null"); return; }
        if (v instanceof String) { writeString(sb, (String) v); return; }
        if (v instanceof Boolean) { sb.append(((Boolean) v).booleanValue() ? "true" : "false"); return; }
        if (v instanceof Number) { writeNumber(sb, (Number) v); return; }
        if (v instanceof Map) {
            Map<String, Object> m = (Map<String, Object>) v;
            if (m.isEmpty()) { sb.append("{}"); return; }
            sb.append('{');
            boolean first = true;
            for (Map.Entry<String, Object> e : m.entrySet()) {
                if (!first) sb.append(',');
                first = false;
                if (pretty) { sb.append('\n'); indent(sb, depth + 1); }
                writeString(sb, e.getKey());
                sb.append(pretty ? ": " : ":");
                writeValue(sb, e.getValue(), pretty, depth + 1);
            }
            if (pretty) { sb.append('\n'); indent(sb, depth); }
            sb.append('}');
            return;
        }
        if (v instanceof List) {
            List<Object> l = (List<Object>) v;
            if (l.isEmpty()) { sb.append("[]"); return; }
            boolean inline = true;
            if (pretty) {
                for (Object o : l) if (!isScalar(o)) { inline = false; break; }
            }
            sb.append('[');
            boolean first = true;
            for (Object o : l) {
                if (!first) sb.append(pretty && inline ? ", " : ",");
                first = false;
                if (pretty && !inline) { sb.append('\n'); indent(sb, depth + 1); }
                writeValue(sb, o, pretty, depth + 1);
            }
            if (pretty && !inline) { sb.append('\n'); indent(sb, depth); }
            sb.append(']');
            return;
        }
        throw new IllegalArgumentException("Tipo não suportado em JSON: " + v.getClass());
    }

    private static void indent(StringBuilder sb, int n) {
        for (int i = 0; i < n; i++) sb.append("  ");
    }

    /** Whole numbers print without ".0"; other numbers print in plain (non-scientific) notation. */
    public static String formatNumber(double d) {
        if (Double.isNaN(d) || Double.isInfinite(d)) throw new IllegalArgumentException("NaN/Infinito não é JSON válido");
        if (d == Math.rint(d) && Math.abs(d) < 1e15) {
            return Long.toString((long) d);
        }
        String t = Double.toString(d);
        if (t.indexOf('E') >= 0 || t.indexOf('e') >= 0) {
            t = BigDecimal.valueOf(d).stripTrailingZeros().toPlainString();
        }
        return t;
    }

    private static void writeNumber(StringBuilder sb, Number n) {
        if (n instanceof Long || n instanceof Integer || n instanceof Short || n instanceof Byte) {
            sb.append(n.longValue());
        } else {
            sb.append(formatNumber(n.doubleValue()));
        }
    }

    private static void writeString(StringBuilder sb, String s) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                case '\b': sb.append("\\b"); break;
                case '\f': sb.append("\\f"); break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        sb.append('"');
    }

    // ------------------------------------------------------------------ tolerant accessors

    @SuppressWarnings("unchecked")
    public static Map<String, Object> asObject(Object o) {
        return (o instanceof Map) ? (Map<String, Object>) o : null;
    }

    @SuppressWarnings("unchecked")
    public static List<Object> asArray(Object o) {
        return (o instanceof List) ? (List<Object>) o : null;
    }

    public static double num(Object o, double def) {
        if (o instanceof Number) return ((Number) o).doubleValue();
        if (o instanceof String) {
            try { return Double.parseDouble(((String) o).trim()); } catch (NumberFormatException e) { return def; }
        }
        return def;
    }

    public static int intVal(Object o, int def) {
        if (o instanceof Number) return (int) Math.round(((Number) o).doubleValue());
        if (o instanceof String) {
            try { return (int) Math.round(Double.parseDouble(((String) o).trim())); } catch (NumberFormatException e) { return def; }
        }
        return def;
    }

    public static String str(Object o, String def) {
        if (o instanceof String) return (String) o;
        if (o instanceof Number || o instanceof Boolean) return String.valueOf(o);
        return def;
    }

    public static boolean bool(Object o, boolean def) {
        if (o instanceof Boolean) return ((Boolean) o).booleanValue();
        if (o instanceof String) return "true".equalsIgnoreCase((String) o);
        if (o instanceof Number) return ((Number) o).doubleValue() != 0;
        return def;
    }

    public static Object get(Object obj, String key) {
        Map<String, Object> m = asObject(obj);
        return m == null ? null : m.get(key);
    }

    /** Convenience builder: obj("a", 1, "b", "x"). */
    public static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        for (int i = 0; i + 1 < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    public static List<Object> arr(Object... items) {
        List<Object> l = new ArrayList<Object>();
        for (Object o : items) l.add(o);
        return l;
    }
}
