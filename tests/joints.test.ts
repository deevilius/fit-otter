import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/db/seed';

const joints = (id: string) => EXERCISES.find((e) => e.id === id)!.jointStress;

describe('Gelenkangaben', () => {
  it('nennen bei jedem Drücken Schulter und Ellenbogen', () => {
    const presses = ['bench_press', 'db_bench_press', 'incline_db_press', 'chest_press_machine', 'db_floor_press', 'overhead_press', 'db_shoulder_press', 'shoulder_press_machine',
      'push_up', 'wall_push_up', 'table_push_up', 'knee_push_up', 'narrow_push_up', 'pike_push_up'];
    for (const id of presses) expect(joints(id), id).toEqual(expect.arrayContaining(['shoulder', 'elbow']));
  });

  it('nennen das Handgelenk, wo es abgeknickt stützt oder eine Langhantel hält', () => {
    for (const id of ['bench_press', 'overhead_press', 'push_up', 'wall_push_up', 'table_push_up', 'knee_push_up', 'narrow_push_up', 'pike_push_up', 'bird_dog',
      'donkey_kick', 'bear_plank']) {
      expect(joints(id), id).toContain('wrist');
    }
  });

  it('nennen den unteren Rücken, wo er unter Last halten muss', () => {
    for (const id of ['squat', 'deadlift', 'romanian_deadlift', 'db_rdl', 'barbell_row', 'overhead_press', 'superman', 'hip_hinge', 'leg_raise',
      'db_bent_row', 'back_extension', 'reverse_crunch']) {
      expect(joints(id), id).toContain('lower_back');
    }
  });
});
