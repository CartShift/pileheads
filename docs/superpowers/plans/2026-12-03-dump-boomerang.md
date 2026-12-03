# DUMP Boomerang Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans.

**Goal:** make the same authoritative pile visibly travel from the board to a recipient, then back on a legal Counter DUMP, without gating gameplay.

1. Add motion-director regression cases for one DUMP, a paired counter in a batched snapshot, sequential updates, rewind, wrong sender, empty pile, and hidden tab. Keep the existing latest-only cursor for other moves.
2. Add a dedicated two-beat presentation track to MoveTheater. Use card-back artwork and exact transfer counts. Give a valid immediate reply one pending slot. Reset on new game, rewind, resize and tab backgrounding; render a light static announcement for reduced motion.
3. Put the existing two legal counter actions near the hand with the exact count in the primary button. Keep engine, deadlines, accessibility, and keyboard behavior intact.
4. Run all core tests, production build and a deterministic browser capture of both beats. Verify that a real bot immediately returns the same pile and that reduced motion does not render a flying stack. Export a short portrait version from that capture.
