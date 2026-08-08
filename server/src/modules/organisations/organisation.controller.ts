import { createScopedCrudController } from '../masterData/scopedCrud.controller.js';
import { organisationService } from './organisation.service.js';
const controller=createScopedCrudController(organisationService,'organisation');
export const listOrganisations=controller.list;export const getOrganisation=controller.get;export const createOrganisation=controller.create;export const updateOrganisation=controller.update;export const archiveOrganisation=controller.archive;
