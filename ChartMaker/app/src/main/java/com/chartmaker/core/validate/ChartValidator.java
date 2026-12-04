package com.chartmaker.core.validate;

import com.chartmaker.core.model.Chart;
import com.chartmaker.core.model.Note;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import com.chartmaker.core.validate.Issue.Severity;

/** Checks a chart for structural problems and common charting mistakes. Pure Java. */
public final class ChartValidator {
    private ChartValidator() {}

    public static final double MIN_GAP_MS = 20;

    public static List<Issue> validate(Chart c) {
        List<Issue> out = new ArrayList<Issue>();

        if (!(c.bpm > 0) || Double.isInfinite(c.bpm) || Double.isNaN(c.bpm))
            out.add(new Issue(Severity.ERROR, "bpm", "BPM inválido (" + c.bpm + "). Use um valor maior que zero.", -1));
        if (!(c.speed > 0) || Double.isNaN(c.speed))
            out.add(new Issue(Severity.ERROR, "speed", "Velocidade das notas inválida (" + c.speed + ").", -1));
        if (c.songName == null || c.songName.trim().isEmpty())
            out.add(new Issue(Severity.ERROR, "name", "O chart não tem nome de música.", -1));
        if (c.difficultyName == null || c.difficultyName.trim().isEmpty())
            out.add(new Issue(Severity.ERROR, "diff", "O chart não tem nome de dificuldade.", -1));
        if (c.sections.isEmpty())
            out.add(new Issue(Severity.ERROR, "sections", "O chart não tem nenhuma seção.", -1));
        if (c.notes.isEmpty())
            out.add(new Issue(Severity.WARNING, "empty", "O chart não tem notas.", -1));
        if (c.instFile == null || c.instFile.isEmpty())
            out.add(new Issue(Severity.INFO, "noaudio", "Nenhuma música (Inst) importada neste chart.", -1));
        if (out.size() > 0 && hasError(out)) return out; // timing is unusable; skip note checks

        double dur = c.durationMs();
        List<Note> ns = new ArrayList<Note>(c.notes);
        java.util.Collections.sort(ns);

        // last note per lane to detect duplicates / overlaps
        Note[] last = new Note[8];
        int reported = 0;
        for (Note n : ns) {
            if (n.data < 0 || n.data > 7) {
                out.add(new Issue(Severity.ERROR, "lane", "Nota com coluna inválida (" + n.data + ").", n.time));
                continue;
            }
            if (n.time < 0)
                out.add(new Issue(Severity.ERROR, "negtime", "Nota com tempo negativo (" + fmt(n.time) + " ms).", n.time));
            if (n.time >= dur + 1)
                out.add(new Issue(Severity.ERROR, "outside", "Nota fora das seções do chart em " + fmt(n.time) + " ms.", n.time));
            if (c.audioLengthMs > 0 && n.time > c.audioLengthMs + 500)
                out.add(new Issue(Severity.WARNING, "afteraudio", "Nota depois do fim da música em " + fmt(n.time) + " ms.", n.time));

            Note p = last[n.data];
            if (p != null) {
                double gap = n.time - p.time;
                if (gap < 0.5) {
                    if (reported++ < 200)
                        out.add(new Issue(Severity.WARNING, "dup", "Notas duplicadas na mesma coluna em " + fmt(n.time) + " ms.", n.time));
                } else if (p.isHold() && n.time < p.end() - 0.5) {
                    if (reported++ < 200)
                        out.add(new Issue(Severity.WARNING, "overlap", "Nota dentro de uma nota sustentada (coluna " + laneName(n.data) + ") em " + fmt(n.time) + " ms.", n.time));
                } else if (gap < MIN_GAP_MS) {
                    if (reported++ < 200)
                        out.add(new Issue(Severity.INFO, "close", "Notas muito próximas (" + fmt(gap) + " ms) na coluna " + laneName(n.data) + " em " + fmt(n.time) + " ms.", n.time));
                }
            }
            if (n.isHold() && n.length < 30)
                out.add(new Issue(Severity.INFO, "tinyhold", "Nota sustentada muito curta (" + fmt(n.length) + " ms) em " + fmt(n.time) + " ms.", n.time));
            last[n.data] = n;
        }

        // simultaneous notes (jacks of 3+ lanes on the same side at the same instant)
        int i = 0;
        while (i < ns.size()) {
            int j = i;
            int[] cnt = new int[2];
            while (j < ns.size() && ns.get(j).time - ns.get(i).time < 0.5) {
                if (ns.get(j).data >= 0 && ns.get(j).data <= 7) cnt[ns.get(j).side()]++;
                j++;
            }
            for (int s = 0; s < 2; s++) {
                if (cnt[s] >= 4)
                    out.add(new Issue(Severity.INFO, "quad", "Quatro notas ao mesmo tempo no lado " + (s == 0 ? "do jogador" : "do oponente") + " em " + fmt(ns.get(i).time) + " ms.", ns.get(i).time));
            }
            i = Math.max(j, i + 1);
        }
        return out;
    }

    public static boolean hasError(List<Issue> l) {
        for (Issue i : l) if (i.severity == Severity.ERROR) return true;
        return false;
    }

    public static int count(List<Issue> l, Severity s) {
        int n = 0;
        for (Issue i : l) if (i.severity == s) n++;
        return n;
    }

    public static String laneName(int data) {
        String[] d = {"LEFT", "DOWN", "UP", "RIGHT"};
        return (data >= 4 ? "oponente " : "jogador ") + d[data & 3];
    }

    private static String fmt(double v) {
        if (v == Math.rint(v)) return Long.toString((long) v);
        return String.format(Locale.US, "%.1f", v);
    }
}
