import Phaser from 'phaser';

// Creem el bus de esdeveniments entre vue i phaser
export const eventBus = new Phaser.Events.EventEmitter();