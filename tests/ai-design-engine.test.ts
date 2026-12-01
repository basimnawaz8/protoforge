import { describe, it, expect } from 'vitest';
import { analyzePromptDomain, synthesizeTailoredLayout } from '../src/lib/ai-design-engine';

describe('AI Design Engine - Domain Analysis & Synthesis', () => {
  it('identifies fintech dashboard modality correctly', () => {
    const prompt = 'Create a modern fintech dashboard with account balances, transaction history, spending charts, sidebar navigation and a compact data-focused interface.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('fintech-dashboard');
    expect(analysis.themePreset.bg0).toBe('#070a11');
    expect(analysis.themePreset.fontSans).toBe('Public Sans');

    const layout = synthesizeTailoredLayout(prompt);
    expect(layout.theme.fontSans).toBe('Public Sans');
    const blockTypes = layout.blocks.map(b => b.type);
    expect(blockTypes).toContain('app-sidebar');
    expect(blockTypes).toContain('dashboard-stats');
    expect(blockTypes).toContain('dashboard-chart');
    expect(blockTypes).toContain('data-table');
  });

  it('identifies kanban task management app modality correctly', () => {
    const prompt = 'Build a project management kanban app with team boards, active sprint status, and task cards.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('kanban-app');
    expect(analysis.themePreset.accent).toBe('#10b981');

    const layout = synthesizeTailoredLayout(prompt);
    const blockTypes = layout.blocks.map(b => b.type);
    expect(blockTypes).toContain('app-sidebar');
    expect(blockTypes).toContain('kanban-board');
  });

  it('identifies luxury ecommerce modality correctly', () => {
    const prompt = 'Design a luxury fashion ecommerce homepage with editorial photography, an asymmetrical layout, serif typography, muted beige colors and a premium visual style.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('ecommerce-luxury');
    expect(analysis.themePreset.fontDisplay).toBe('Playfair Display');

    const layout = synthesizeTailoredLayout(prompt);
    expect(layout.theme.fontDisplay).toBe('Playfair Display');
    const blockTypes = layout.blocks.map(b => b.type);
    expect(blockTypes).toContain('navbar');
    expect(blockTypes).toContain('product-grid');
    expect(blockTypes).toContain('bento-grid');
  });

  it('identifies culinary restaurant modality with high-res photography', () => {
    const prompt = 'Build a restaurant website for an artisanal Japanese ramen bar in Kyoto, with warm ambient imagery, menu items, opening hours and online table booking.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('restaurant-culinary');
    expect(analysis.themePreset.fontDisplay).toBe('Cinzel');

    const layout = synthesizeTailoredLayout(prompt);
    const blockTypes = layout.blocks.map(b => b.type);
    expect(blockTypes).toContain('hero');
    expect(blockTypes).toContain('features');
    expect(blockTypes).toContain('gallery');
  });

  it('identifies architecture portfolio modality with asymmetric grid', () => {
    const prompt = 'Architectural portfolio for an avant-garde studio in Zurich featuring brutalist aesthetics, project gallery, bento grid showcases and minimal typography.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('architecture-portfolio');

    const layout = synthesizeTailoredLayout(prompt);
    const blockTypes = layout.blocks.map(b => b.type);
    expect(blockTypes).toContain('bento-grid');
    expect(blockTypes).toContain('gallery');
  });

  it('handles generic developer platform modality seamlessly', () => {
    const prompt = 'An enterprise cloud API gateway with high throughput and low latency developer docs.';
    const analysis = analyzePromptDomain(prompt);

    expect(analysis.modality).toBe('developer-platform');

    const layout = synthesizeTailoredLayout(prompt);
    expect(layout.blocks.length).toBeGreaterThanOrEqual(4);
  });
});
