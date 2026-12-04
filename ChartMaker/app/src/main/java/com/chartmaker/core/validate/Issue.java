package com.chartmaker.core.validate;

public final class Issue {
    public enum Severity { ERROR, WARNING, INFO }

    public final Severity severity;
    public final String message;
    /** Time (ms) the issue refers to, or -1 when not tied to a position. */
    public final double timeMs;
    public final String code;

    public Issue(Severity severity, String code, String message, double timeMs) {
        this.severity = severity; this.code = code; this.message = message; this.timeMs = timeMs;
    }

    @Override public String toString() { return severity + ": " + message; }
}
