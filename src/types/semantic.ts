export type SemanticModelStatus = 'active' | 'archived';
export type SemanticVersionStatus = 'draft' | 'validating' | 'invalid' | 'published' | 'archived';
export type SemanticNodeKind = 'concept' | 'property';
export type SemanticMappingKind = 'table' | 'column' | 'collection' | 'field';
export type SchemaScanStatus = 'scanning' | 'completed' | 'partial' | 'failed';
export type SemanticValidationSeverity = 'info' | 'warning' | 'error';

export interface OntologyScope {
  id: string;
  systemName: string;
  domainName: string;
}

export interface SemanticModel {
  id: string;
  name: string;
  domain: string;
  scopeId?: string;
  description?: string;
  status: SemanticModelStatus;
  activeVersionId?: string;
  activeVersionNo?: number;
  mappingCoverage?: number;
  validationStatus?: SemanticVersionStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface SemanticModelQueryDTO {
  page?: number;
  size?: number;
  keyword?: string;
  domain?: string;
  scopeId?: string;
  status?: SemanticModelStatus;
}

export interface SemanticModelCreateDTO {
  name: string;
  domain: string;
  scopeId?: string;
  description?: string;
}

export interface SemanticModelUpdateDTO extends SemanticModelCreateDTO {
  expectedRevision: number;
}

export interface SemanticVersion {
  readiness?: OntologyReleaseReadiness;
  id: string;
  modelId: string;
  versionNo: number;
  status: SemanticVersionStatus;
  sourceSnapshotId?: string;
  checksum?: string;
  tripleCount: number;
  validationReport?: string;
  revision: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SemanticVersionCreateDTO {
  structured?: boolean;
  sourceSnapshotId?: string;
}

export interface SemanticGraphQueryDTO {
  focusNodeId?: string;
  keyword?: string;
  nodeKind?: SemanticNodeKind;
  depth?: 1 | 2;
  page?: number;
  size?: number;
}

export interface SemanticGraphNode {
  id: string;
  iri: string;
  name: string;
  label?: string;
  description?: string;
  kind: SemanticNodeKind;
  synonyms: string[];
  dataType?: string;
  required?: boolean;
  mapping?: SemanticPhysicalMapping;
}

export interface SemanticGraphEdge {
  id: string;
  source: string;
  target: string;
  predicate: string;
  label?: string;
  inferred?: boolean;
}

export interface SemanticGraphPage {
  nodes: SemanticGraphNode[];
  edges: SemanticGraphEdge[];
  totalNodes: number;
  hasMore: boolean;
  focusNodeId?: string;
}

export interface SemanticNodeUpdateDTO {
  name: string;
  label?: string;
  description?: string;
  synonyms?: string[];
  dataType?: string;
  required?: boolean;
  mapping?: SemanticPhysicalMapping;
  expectedRevision: number;
}

export interface SemanticNodeUpdateResult {
  versionId: string;
  revision: number;
  node: SemanticGraphNode;
}

export interface SemanticPhysicalMapping {
  id?: string;
  sourceId: string;
  semanticIri: string;
  physicalObject: string;
  physicalField?: string;
  mappingKind: SemanticMappingKind;
}

export interface SchemaSnapshot {
  id: string;
  sourceId: string;
  sourceName?: string;
  databaseType: string;
  fingerprint?: string;
  status: SchemaScanStatus;
  objectCount: number;
  fieldCount: number;
  driftDetected?: boolean;
  warningCount?: number;
  errorMessage?: string;
  scannedAt?: string;
  createdAt: string;
}

export interface SchemaScanDTO {
  catalog?: string;
  schema?: string;
  includeObjects?: string[];
}

export interface SemanticValidationIssue {
  code: string;
  severity: SemanticValidationSeverity;
  message: string;
  nodeId?: string;
  semanticIri?: string;
  path?: string;
}

export interface SemanticValidationResult {
  valid: boolean;
  versionId: string;
  revision: number;
  issues: SemanticValidationIssue[];
  validatedAt: string;
}

export type OntologyPublishPurpose = 'CONTEXT' | 'QUERY';

export interface SemanticVersionActionDTO {
  purpose?: OntologyPublishPurpose;
  expectedRevision: number;
}

export interface OntologyReleaseReadiness {
  contextReady: boolean;
  validationReady: boolean;
  queryReady: boolean;
}

export interface SemanticPublishResult {
  readiness?: OntologyReleaseReadiness;
  modelId: string;
  version: SemanticVersion;
  activated: boolean;
}

export type SemanticQueryInterpretationStatus = 'READY' | 'CLARIFICATION' | 'REJECTED';

export interface SemanticQueryInterpretRequest {
  datasetId?: string;
  question: string;
  semanticVersionId: string;
  sourceId: string;
  context?: string;
}

export interface SemanticQueryMetric {
  iri: string;
  alias: string;
  aggregation: string;
  physicalObject: string;
  physicalField: string;
}

export interface SemanticQueryDimension {
  iri: string;
  alias: string;
  timeGrain?: string;
  physicalObject: string;
  physicalField: string;
}

export interface SemanticQueryFilter {
  iri: string;
  alias: string;
  operator: string;
  value: string;
  physicalObject: string;
  physicalField: string;
}

export interface SemanticQueryTimeRange {
  fieldIri: string;
  relativeDays?: number;
  from?: string;
  to?: string;
}

export interface SemanticQueryOutput {
  view: string;
  reason: string;
}

export interface SemanticQueryIntent {
  semanticVersionId: string;
  sourceId: string;
  metrics: SemanticQueryMetric[];
  dimensions: SemanticQueryDimension[];
  filters: SemanticQueryFilter[];
  timeRange?: SemanticQueryTimeRange;
  limit: number;
  output: SemanticQueryOutput;
}

export interface SemanticQueryClarification {
  code: string;
  question: string;
  options: string[];
  candidateIris: string[];
}

export interface SemanticQueryInterpretation {
  status: SemanticQueryInterpretationStatus;
  question: string;
  semanticVersionId: string;
  sourceId: string;
  intent?: SemanticQueryIntent;
  clarifications: SemanticQueryClarification[];
  reasons: string[];
}

export interface SemanticQueryExecutionRequest {
  datasetId?: string;
  question: string;
  semanticVersionId?: string;
  sourceId?: string;
  context?: string;
  expectedPlanHash?: string;
  maxRows?: number;
  timeoutSeconds?: number;
}

export interface SemanticQueryPlanColumn {
  role: string;
  alias: string;
  expression?: string;
  semanticIri: string;
}

export interface SemanticQueryPlanLineage {
  semanticIri: string;
  sourceId: string;
  physicalObject: string;
  physicalField: string;
}

export interface SemanticQueryPlan {
  status: SemanticQueryInterpretationStatus;
  datasetId?: string;
  datasetName?: string;
  queryPath?: 'PUBLISHED_ONTOLOGY' | 'LEGACY_SEMANTIC' | 'NL2SQL';
  routeReason?: string;
  intent?: SemanticQueryIntent;
  question: string;
  semanticVersionId: string;
  sourceId: string;
  databaseType?: string;
  planHash?: string;
  language?: string;
  statement?: string;
  parameterNames: string[];
  columns: SemanticQueryPlanColumn[];
  lineage: SemanticQueryPlanLineage[];
  warnings: string[];
  clarifications: SemanticQueryClarification[];
  reasons: string[];
}

export interface SemanticQueryPlanEvent {
  type: 'progress' | 'plan' | 'done' | 'error';
  presentation?: 'SEPARATE' | 'ALIGN_MONTH' | 'DISTINCT' | 'JOINT';
  index?: number;
  question?: string;
  message?: string;
  plan?: SemanticQueryPlan;
}

export interface SemanticQueryExplain {
  planHash: string;
  language: string;
  statement: string;
  parameterNames: string[];
  columns: SemanticQueryPlanColumn[];
  lineage: SemanticQueryPlanLineage[];
  warnings: string[];
}

export interface SemanticQueryExecutionResult {
  planHash: string;
  rows: Array<Record<string, unknown>>;
  columns: SemanticQueryPlanColumn[];
  lineage: SemanticQueryPlanLineage[];
  rowCount: number;
  truncated: boolean;
  elapsedMs: number;
  auditId?: string;
  warnings: string[];
  queryPath?: SemanticQueryPlan['queryPath'];
  validation?: SemanticResultValidation;
}

export interface SemanticResultValidation {
  technicalStatus: 'PASSED' | 'NOT_CHECKED';
  resultStatus: 'COMPLETE' | 'EMPTY' | 'TRUNCATED';
  businessStatus: 'MATCHED' | 'MISMATCH' | 'NOT_CHECKED';
  businessReason?: string;
  checkedAt?: string;
  baselineLabel?: string;
  comparedRows?: number;
  missingReferenceGroups?: number;
  extraReferenceGroups?: number;
  differingGroups?: number;
  comparedWindow?: { from: string; to: string; timeZone: string };
}

export interface SemanticQueryReference {
  measurePropertyId: string;
  aggregation: OntologyQueryProfile['measures'][number]['aggregation'];
  referenceObject: string;
  referenceColumn: string;
  dimensions: { propertyId: string; referenceColumn: string }[];
  timeReferenceColumn?: string;
  label: string;
  tolerance?: string;
}

export interface OntologySchemaObject {
  key: string;
  namespace?: string;
  name: string;
  type: string;
  fields: { name: string; dataType: string; nullable: boolean }[];
  primaryKey: string[];
  foreignKeys: {
    name?: string;
    columns: string[];
    referencedSchema?: string;
    referencedObject: string;
    referencedColumns: string[];
  }[];
}

export interface OntologySchemaSnapshot {
  databaseType?: string;
  id: string;
  sourceId: string;
  status: SchemaScanStatus;
  schema: { catalog?: string; schema?: string; objects: OntologySchemaObject[] };
}

export type OntologyDataType = 'string' | 'integer' | 'decimal' | 'boolean' | 'date' | 'dateTime';

interface OntologyNamedItem {
  id: string;
  name: string;
  label: string;
}

export interface OntologyClass extends OntologyNamedItem {
  description?: string;
  sourceObject?: string;
}

export interface OntologyProperty extends OntologyNamedItem {
  classId: string;
  dataType: OntologyDataType;
  required: boolean;
  sourceField?: string;
}

export interface OntologyRelationship extends OntologyNamedItem {
  fromClassId: string;
  toClassId: string;
  kind: 'RELATION' | 'SUBCLASS';
}

export interface OntologyQueryProfile {
  classId: string;
  timeZone: string;
  measures: { propertyId: string; aggregation: 'sum' | 'count' | 'avg' | 'min' | 'max' }[];
  dimensions: { propertyId: string }[];
  filters: { propertyId: string; values: { label: string; value: string }[] }[];
  time?: { propertyId: string; grains: ('minute' | 'hour' | 'day' | 'week' | 'month')[] };
}

export interface GrantedSemanticDataset {
  id: string;
  name: string;
  sourceId: string;
  publishedVersionId?: string | null;
  schemaSnapshotId?: string | null;
  allowNl2sql?: boolean;
  canExplore?: boolean;
  policyRevision: number;
  canQuery: boolean;
  canExport: boolean;
}

export interface OntologyConfiguration {
  queryProfile?: OntologyQueryProfile | null;
  classes: OntologyClass[];
  properties: OntologyProperty[];
  relationships: OntologyRelationship[];
}

export interface OntologyConfigurationState {
  readiness?: OntologyReleaseReadiness;
  revision: number;
  editable: boolean;
  configuration: OntologyConfiguration | null;
  sourceId?: string;
  sourceSnapshotId?: string;
}

export interface OntologyArtifacts {
  ontologyTurtle: string;
  shapesTurtle: string;
}

export interface OntologySuggestion {
  configuration: OntologyConfiguration;
  summary: string;
  assumptions: string[];
}

export interface OntologySuggestionRequest {
  expectedRevision: number;
  goal: string;
  selectedObjects: string[];
}
