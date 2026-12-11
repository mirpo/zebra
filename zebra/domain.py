"""Domain objects the source parsers produce and the graph stores."""

from pydantic import BaseModel, ConfigDict, computed_field


class _Fact(BaseModel):
    """Base for parsed facts: immutable, and unknown fields are an error."""

    model_config = ConfigDict(frozen=True, extra="forbid")


class Term(_Fact):
    """An HPO term and its direct parents."""

    id: str
    name: str
    parents: tuple[str, ...]
    obsolete: bool = False
    synonyms: tuple[str, ...] = ()
    alt_ids: tuple[str, ...] = ()
    replaced_by: tuple[str, ...] = ()


class Annotation(_Fact):
    """A disease has, or explicitly lacks, a phenotype term.

    Frequency is kept as the source writes it: "1/2", "45%" or an HPO frequency term.
    """

    disease_id: str
    disease_name: str
    term_id: str
    frequency: str
    negated: bool
    references: tuple[str, ...] = ()


class GeneAssociation(_Fact):
    """A gene linked to a disease. Kind is MENDELIAN, POLYGENIC or UNKNOWN."""

    disease_id: str
    gene_symbol: str | None
    ncbi_gene_id: str
    kind: str


class Variant(_Fact):
    """A small variant as a VCF record."""

    assembly: str
    chrom: str
    pos: int
    ref: str
    alt: str

    @computed_field
    @property
    def id(self) -> str:
        """Assembly, contig, position, ref and alt: the same variant in two cases gets one id."""
        return f"{self.assembly}:{self.chrom}:{self.pos}:{self.ref}>{self.alt}"


class Case(_Fact):
    """A published patient: the paper describing it, observed and excluded terms, diagnosis, genes and variants."""

    id: str
    paper: str | None = None
    present: tuple[str, ...]
    excluded: tuple[str, ...]
    disease_ids: tuple[str, ...]
    genes: tuple[str, ...]
    variants: tuple[Variant, ...]
